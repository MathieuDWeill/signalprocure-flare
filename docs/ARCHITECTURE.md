# Architecture & threat model

## Trust split

| Data / action | Public chain | FCC TEE | Buyer UI |
|---|---:|---:|---:|
| RFQ identifier | yes | yes | yes |
| maximum budget | commitment preferred | yes | yes |
| raw supplier bid | no | yes | yes |
| supplier scoring inputs | no | yes | yes |
| bid-bundle commitment | yes | yes | yes |
| winning wallet | yes after award | yes | yes |
| decision commitment | yes | yes | yes |
| settlement | yes | no | yes |

## Main threats addressed

- **Bid leakage:** plaintext does not belong on-chain in the FCC path.
- **Result substitution:** decision signature binds supplier + commitments.
- **Replay:** digest binds chain ID + contract + purchase ID.
- **Buyer changing bids after result:** award binds `bidBundleCommitment` stored before relay.
- **Hidden arbitrary AI choice:** the demo scorer is deterministic and policy-driven; production extension must preserve auditable policy semantics.

## Out of scope for hackathon

- supplier legal identity
- invoice/tax compliance
- delivery disputes
- production key lifecycle
- TEE compromise economics
- audited token wrappers
