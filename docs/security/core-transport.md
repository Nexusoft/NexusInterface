# Core transport security

The embedded Core launch requests `-ssl=1`, `-p2pssl=1` and, by default,
`-apissl=1`. These flags must not be interpreted as proof that node-to-node
traffic is encrypted or that peer identities are authenticated.

On the inspected LLL-TAO `NODE5` branch, `-p2pssl` is not read. `-ssl`
enables the Tritium SSL listener but its configured SSL port is zero: a bind
can select an ephemeral port rather than a discoverable peer TLS endpoint.
Peer connection attempts may fall back to plaintext. The shared SSL context
also uses a verification callback that accepts invalid certificates and, when
no certificate is configured, generates an ephemeral localhost certificate.
Neither constitutes authenticated peer transport.

The Interface-to-Core API is separate: remote Core endpoints require HTTPS
and certificate verification; literal loopback is allowed to use plaintext
and does not verify TLS certificates. This loopback exception does not
authenticate a process listening on the local port.

Mining TLS has separate listeners and configuration. It is experimental and
not yet ready for deployment. Until authenticated transports and peer
discovery are implemented and tested end to end, use a trusted encrypted
tunnel where confidentiality or peer identity is required.

A safe P2P upgrade needs stable peer certificates or another authenticated
identity scheme, a discoverable TLS port/capability, verification on outgoing
connections, and an explicit compatibility and no-downgrade policy. It must
be rolled out separately from the Interface API and mining transports.

## Proposed general-node identity

Use a persistent node-specific key, independent of wallet login, and pin a
peer's public key on first contact. The first connection is vulnerable to
interception: a pin proves continuity with the first observed key, not an
operator's real-world identity. A pin mismatch, missing pinned TLS endpoint,
or trust-store error must fail closed rather than fall back to plaintext.
Legacy compatibility for unknown peers still permits plaintext and is
vulnerable to downgrade or discovery interference.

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

This is a design direction, not implemented P2P transport.
