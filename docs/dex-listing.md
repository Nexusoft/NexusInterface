# Creator-controlled DEX listings

Tokens default to unlisted, including existing tokens. The original creator can
select **List on DEX** during creation or in Token Details in either theme.
Other updated wallets discover the decision through their connected core.
This controls this interface's listings and trade submissions, not protocol-level
trading permissions. Turning it off does not cancel existing orders. The DEX's
unlisted-pair selector lets account holders manage and cancel those orders.

Each toggle publishes a separate JSON asset with immutable string fields:

| Field | Value |
| --- | --- |
| `dex_protocol` | `nexus-interface-dex-listing-v1` |
| `dex_token` | Token register address |
| `dex_quote` | `0` (NXS) |
| `dex_enabled` | `1` or `0` |

Asset creation and network fees apply to each decision. Decisions are append-only
to preserve attribution even if a register is transferred later. Readers verify
the asset's CREATE history against the token's CREATE owner, and use the original
creation fields rather than trusting the current owner or edited fields. The
latest creation timestamp wins; conflicting decisions within the same second
resolve to unlisted. Publish another decision in a later second to resolve that
conflict. No verified decision means unlisted.

The implementation requires public asset enumeration and complete indexed token
and asset CREATE history from the connected core. Unsupported endpoints,
incomplete history, or failed reads prevent listing verification and new trades.
This implementation scans listing records and verifies histories; a large registry
will need an index/cache that preserves the same authority checks.

Token creation and listing are separate transactions. If token creation succeeds
but listing cannot yet be verified/submitted, the UI reports that the token was
created and directs the user to Token Details after confirmation. It never retries
token creation for a listing failure. A submitted decision is not displayed as
confirmed until refreshed from the core. DEX discovery refreshes every five minutes
and after a local listing submission; new trades recheck listing state after PIN
confirmation. External clients may continue to trade.

Validation: `node internals/scripts/test-dex-listing.cjs` and
`node internals/scripts/test-dex.cjs`. Live multi-wallet propagation and transaction
confirmation still require testing against a synced core; automated checks use
mock API responses and do not submit transactions.
