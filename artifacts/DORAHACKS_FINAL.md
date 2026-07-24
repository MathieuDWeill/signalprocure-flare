# SignalProcure — DoraHacks final copy

## Selected bounties
- Confidential Compute Apps
- Interoperable Asset Products

## One-liner
SignalProcure lets companies and AI agents evaluate supplier bids privately inside Flare Confidential Compute, publish only a verifiable award, and settle the winning supplier with FAssets-compatible XRP liquidity.

## Target user
Procurement teams, sourcing platforms, treasury teams, and autonomous purchasing agents that cannot reveal competitive bid terms on a public chain.

## Product flow
Private RFQ → encrypted bid bundle → deterministic policy in FCC → TEE-signed award → on-chain verification → FTestXRP/FXRP-compatible settlement.

## Flare integration
1. **FCC:** raw supplier bids and policy evaluation are designed to execute inside a TEE extension; only the winner and cryptographic commitments leave the private boundary.
2. **FAssets:** the escrow accepts the Coston2 FTestXRP ERC-20 (`0x0b6A3645c240605887a5532109323A3E12273dc7`) and is mainnet-FXRP compatible.
3. **FTSOv2:** XRP/USD is resolved through FlareContractRegistry and read from FTSOv2 for a protocol-native price reference.

## Evidence
- Status: **LOCAL ONLY — deploy before submission**
- SignalProcureEscrow: `<DEPLOY_ME>`
- Deployment transaction: `<DEPLOY_TX>`
- FCC/simulated-TEE signer: `<FCC_TEE_SIGNER>`
- RFQ commitment: `0x1495056f309befe925dd86cdd71f34a817a4dfc8eff75fb96fc2ad685fcf5c6d`
- Bid bundle commitment: `0x5d65f7574d7b5b8ec0a8d75df2f21403c5e4206ae7fee3b84efbea6ab3a1df37`
- Policy commitment: `0xf995974206d357a12f4db626c91bc4d32e2fd817e44912201ec24cc2d596ca55`

## What was built during Summer Signal
Flare-specific escrow, chain/domain-bound confidential award verification, FAssets settlement path, FTSOv2 registry integration, FCC handler core, deterministic procurement policy, API/UI, deployment evidence tooling, tests and judge documentation.

## Existing work disclosure
The general procurement-agent thesis predates Summer Signal. The Flare-specific smart contracts, FCC architecture/handler, Flare protocol integrations and hackathon demo are the new work represented by this repository. Update this paragraph against git history before submission.

## Integrity note
Synthetic suppliers in the demo are illustrative. Do not claim real users, live procurement spend, production FCC attestation, Coston2 transactions, or partner traction unless separately evidenced.

## Roadmap
Pilot private RFQs with design partners; add supplier credential proofs, disputes/milestone releases, stable-value quote conversion, and production-grade confidential deployment.
