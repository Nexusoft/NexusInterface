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
