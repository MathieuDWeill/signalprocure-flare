# Judge FAQ

## Why does this need Flare?
SignalProcure needs two properties at the same transaction boundary: private commercial evaluation and verifiable interoperable settlement. FCC is used for the private supplier-selection computation; FAssets/FXRP provides an XRP-backed ERC-20 settlement rail; FTSOv2 provides the on-chain XRP/USD reference price.

## Why not just use a normal backend?
A normal backend can keep bids private, but the buyer/supplier must trust the backend operator's award and payment logic. SignalProcure publishes commitments before the decision and accepts only a TEE-signed result before the escrow can settle.

## What remains private?
In the intended FCC path: raw losing bids, negotiated unit prices, supplier risk inputs and private policy parameters. Public output is intentionally minimized to the winning wallet plus commitments and metadata required for verification.

## What is public?
Purchase amount/token, buyer address, RFQ commitment, bid-bundle commitment, winning supplier wallet, decision commitment, lifecycle events and settlement transaction.

## Is the demo using real companies or traction?
No. Demo suppliers and buyer are synthetic unless the submission is later updated with independently verifiable real-user evidence.

## Is FTestXRP the same as mainnet FXRP?
No. Coston2 FTestXRP is testnet-only. It demonstrates the FAssets-compatible settlement path without claiming mainnet value.

## Is local Hardhat execution FCC evidence?
No. `artifacts/local_e2e.json` proves only that contract state transitions and cryptographic signer verification work locally. FCC/Coston2 proof must be captured separately in `artifacts/e2e.json`.

## What is the trust model?
The buyer trusts Flare's FCC/TEE framework for confidential execution and the configured procurement policy. Settlement itself is enforced by the escrow contract once a valid decision signature has been relayed.

## Biggest production gaps?
Independent audit, supplier identity/KYB, disputes, richer role-based access control, production-grade confidential input delivery, and operational key/TEE lifecycle controls.
