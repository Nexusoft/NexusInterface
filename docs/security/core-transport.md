# Core transport security

## Audit: what the Interface actually encrypts

The Interface launches the bundled Core and calls its API. Core, not the
Interface, owns Tritium peer-to-peer (P2P) sockets. The Interface retains
its historical `-ssl=1` and `-p2pssl=1` defaults, but now defers to explicit
`ssl=` and `p2pssl=` entries in the embedded Core's `nexus.conf`. For example,
`ssl=0` disables the legacy peer TLS listener on the audited Core without
changing API HTTPS. It does **not** disable P2P or require encrypted P2P.

- **Protocol floor and negotiation.** The bundled Linux x64 build (Core
  5.1.7-rc6 build 4, OpenSSL 3.5.9) rejected TLS 1.0 and 1.1 and negotiated
  TLS 1.2 and 1.3 on both the legacy Tritium TLS socket and the API HTTPS
  socket under its default policy in an isolated test. With a deliberately
  permissive OpenSSL configuration, the same binary accepted TLS 1.0.
  Legacy Core had no explicit minimum on its shared TLS context; the floor
  depended on the library policy, not the Interface. A separate Core patch
  sets an explicit TLS 1.2 floor and still allows newer versions. The Linux
  result does not establish behavior on macOS, Windows, or override builds.
- **Scope and lifetime.** On a socket that successfully negotiates TLS, Core
  uses `SSL_read` and `SSL_write` for subsequent LLP messages, including
  queued writes. It does not unwrap the socket back to plaintext after the
  handshake. The bundled Linux build exchanged Tritium VERSION messages
  over both TLS 1.2 and 1.3 after the handshake. A new connection makes a
  new transport decision.
- **Coverage and trust.** On this Core, `p2pssl` is ignored. The legacy
  Tritium TLS listener binds port zero, which the OS resolves to an
  ephemeral port. The plaintext listener is separate and active by
  default. Legacy peer selection can fall back to plaintext and built-in
  seed connections explicitly dial plaintext. Do not treat `sslrequired`
  on this build as an all-path downgrade guarantee. The shared TLS context
  accepts invalid peer certificates and normally serves a generated local
  certificate, so successful legacy TLS does not authenticate peer identity.
- **Handshake completion.** The legacy inbound accept loop could mistake
  socket readiness for a completed handshake. The pending Core socket
  changes in the mining TLS layer already fix this shared code path; the
  protocol-floor patch does not duplicate that change.

The Interface-to-Core API is separate: remote Core endpoints require HTTPS
and certificate verification; literal loopback is allowed to use plaintext
and does not verify TLS certificates. This loopback exception does not
authenticate a process listening on the local port. For managed shutdown,
the Interface checks the ownership of both the listener and the connected
socket before sending its stop request.

Mining TLS has separate listeners and configuration. It is experimental and
not yet ready for deployment. Until authenticated transports and peer
discovery are implemented and tested end to end, use a trusted encrypted
tunnel where confidentiality or peer identity is required.

## Upgrade and verification plan

1. **Legacy TLS baseline.** Land the explicit Core TLS 1.2 floor separately
   from the P2P pilot. Rebuild candidate Core assets on Linux, macOS and
   Windows, recording the source revision and OpenSSL version. On each
   packaged build, require protocol-version rejection for TLS 1.0/1.1 and
   successful TLS 1.2/1.3 negotiation (prefer 1.3 when both ends support it).
   Verify API requests, peer I/O after handshakes, reconnects and unchanged
   non-TLS listener policy. A TLS floor is not peer authentication.
2. **Verify the Core pilot independently.** Use its opt-in flags below.
   Assert stable port mapping, outbound pins checked before LLP traffic,
   strict-mode plaintext rejection across every connection path, and
   compatibility behavior behind a shared NAT address. Require a completed
   handshake before counting a connection as TLS. Verify peer traffic by
   exchanging VERSION and syncing blocks; exercise concurrent reads and
   writes, invalid certificates, reconnects, and pin changes. Do not enable
   the pilot by default until the Core release criteria pass, including
   Windows support and key rotation.
3. **Expose measured state before changing defaults.** Have Core report the
   transport per connection and, for TLS, its negotiated version, cipher
   and verification mode. In the Interface, label old cores without those
   fields **Unknown**, not **Plaintext** or **Secure**. Label the API and
   P2P separately. Gate any future Interface control on an explicit Core
   capability, not a launch flag or successful API request.

## Opt-in Core P2P TLS pilot

The matching Core pilot recognizes `p2ptls=1` in its `nexus.conf`, independently
of `p2pssl`, `ssl`, and the Interface API settings. For an isolated lab, also set
`p2ptlslocal=1` on the listening Core and use an explicit
`connect=127.0.0.1:<peer-tls-port>` on the dialing Core. Set `p2ptlsrequired=1`
to disable the legacy plaintext listener. In either pilot mode, outbound
Tritium connections require TLS. The Interface preserves these Core settings
when rewriting API configuration and does not enable them automatically.
Use only a pilot-capable Core binary: older versions can ignore the new flags.
For setup and validation, see the [Core pilot runbook](https://github.com/NamecoinGithub/LLL-TAO/pull/757).

The pilot uses a persistent node-specific key, independent of wallet login, and
pins an outbound peer's public key on first contact. The first connection is vulnerable to
interception: a pin proves continuity with the first observed key, not an
operator's real-world identity. A pin mismatch, missing pinned TLS endpoint,
or trust-store error must fail closed rather than fall back to plaintext.
Compatibility mode still permits plaintext inbound: a source IP and ephemeral
source port do not identify a node behind NAT. A plaintext client sharing a
TLS peer's public IP is not treated as that peer, blocked by that peer's pin,
or authenticated by the Interface. Use required mode to prohibit plaintext.

The implementation must define peer identification across IP changes and
shared addresses, protect and persist the node key and pin database, and
provide an explicit, auditable key-rotation or pin-reset procedure. It must
also distinguish first-contact pins from independently verified identities.

The inspected Core `ACTION::AUTH` handler does not verify a signature: its
signature generation and verification are commented out. A logged-in
sigchain must not be treated as proof of peer identity on that basis.
Any future wallet-identity binding requires a separately reviewed signature
that binds the identity to the specific TLS connection, without exposing
private wallet keys or requiring login for ordinary node synchronization.

The pilot does not provide production capability discovery, verified
first contact, or an Interface control to change Core's peer policy.
