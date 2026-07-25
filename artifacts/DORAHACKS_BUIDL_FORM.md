# DoraHacks BUIDL Form Copy

## Profile / Details

### BUIDL (project) name

SignalProcure

### BUIDL logo

Use: `artifacts/dorahacks_buidl_logo.png`

PNG, 480 x 480 px, under 2 MB.

### Vision

SignalProcure solves a hard problem for procurement teams and autonomous buyer agents: supplier bids contain sensitive commercial terms, but the final award and settlement should still be verifiable.

Today, public blockchains can verify settlement but expose too much data, while traditional procurement software keeps bids private but asks everyone to trust the platform operator. SignalProcure combines both sides: private supplier evaluation through Flare Confidential Compute, on-chain verification of the confidential award, and FTestXRP settlement on Coston2.

The result is private sourcing in, verifiable award and interoperable XRP settlement out.

### Category

AI / Blockchain / Infrastructure / Procurement

### Is this BUIDL an AI Agent?

No

SignalProcure is infrastructure for procurement teams and AI purchasing agents. It is not itself an autonomous agent.

## Links

### GitHub / GitLab / Bitbucket

https://github.com/MathieuDWeill/signalprocure-flare

### Project website

Use the GitHub repository if no separate website is published:

https://github.com/MathieuDWeill/signalprocure-flare

### Demo video

Upload `artifacts/video/signalprocure_flare_submission.mp4` to YouTube as an unlisted or public video, then paste the YouTube URL here.

Local final video path:

`artifacts/video/signalprocure_flare_submission.mp4`

### Social links

DoraHacks requires at least one social link. Use one of Mathieu's public profiles, for example:

`<ADD_X_LINKEDIN_OR_PERSONAL_SITE>`

## Submission

### Selected bounty or bounties

- Confidential Compute Apps
- Interoperable Asset Products

### Short product description

SignalProcure is private procurement infrastructure for AI agents on Flare. Buyers commit an RFQ, supplier bids are evaluated through Flare Confidential Compute, the confidential award is verified on-chain, and the winning supplier is settled with FTestXRP on Coston2.

### Target user

Procurement teams, sourcing platforms, treasury teams, and autonomous purchasing agents that need competitive supplier bidding without publishing raw commercial terms on-chain.

### How the project uses Flare

SignalProcure was demonstrated using the official Flare Confidential Compute simulated-TEE developer workflow connected to real Coston2.

- Flare Confidential Compute: FCC extension registration, instruction submission, `ActionResult`, simulated-TEE signing identity, and on-chain signature verification.
- Coston2: real escrow deployment, procurement lifecycle transactions, FCC relay, and supplier settlement.
- FTestXRP / FAssets-compatible settlement: the winning supplier was settled in FTestXRP on Coston2, with the escrow designed for FXRP-compatible settlement.
- FTSOv2: the contract resolves FtsoV2 through FlareContractRegistry and exposes an XRP/USD reference price read.

TEE hardware attestation is simulated in the developer workflow. The Coston2 transactions and FCC `ActionResult` path are real.

### What was newly built, ported, integrated, or improved

- Flare-specific `SignalProcureEscrow` contract.
- FCC `ActionResult` verification in Solidity.
- Official FCC simulated-TEE developer workflow integration on Coston2.
- Private bid commitment model and canonical commitment verification.
- Fail-closed FCC handler semantics.
- FTestXRP supplier settlement path.
- Coston2 evidence recorder and read-only verifier.
- Local API/UI, policy engine, tests, demo video, and judge documentation.

Prior concept reused: the general procurement-agent product thesis and sourcing workflow.

### Deployment details

Network: Coston2, chainId `114`

SignalProcureEscrow:

`0x33145C082811c5E88ce055DAD816aE540a89da94`

Explorer:

https://coston2-explorer.flare.network/address/0x33145C082811c5E88ce055DAD816aE540a89da94

FCC extension ID:

`0x0000000000000000000000000000000000000000000000000000000000010098`

InstructionSender:

`0xb5E81b755A275519759A15CE31BD51382691A0A8`

TEE signer:

`0x0d4c55998b3F9852E0F04A8a449D03B27d4598Fe`

Purchase ID: `1`

Settlement token: FTestXRP `0x0b6A3645c240605887a5532109323A3E12273dc7`

Settlement amount: `100000` raw FTestXRP

Supplier: `0x3333333333333333333333333333333333333333`

Supplier balance delta: `0 -> 100000` raw FTestXRP

Final state: `Settled`

Key transactions:

- FCC decision relay: https://coston2-explorer.flare.network/tx/0x234033dd681cda44ab97bb328c8d62cf9f515ac5b2ebfe6052b8bb17dca639b8
- Supplier settlement: https://coston2-explorer.flare.network/tx/0xba3a663497b35bfa5978fc30bc85c65c4d08441cb300cf4a0ca200f70474e103

Canonical evidence:

- `artifacts/coston2_fcc_final_evidence.json`
- `artifacts/coston2_readonly_verification.json`

### Testing / traction statement

No production users or commercial traction are claimed. The submission is backed by automated local tests and real Coston2 execution evidence:

- Solidity tests: 21 passing.
- Python tests: 9 passing.
- Local cryptographic E2E: passing.
- Coston2 preflight: passing.
- Read-only Coston2 verification: passing.
- Final video validation: 76.49s, 1920x1080, H.264, AAC, Edge TTS voice `en-US-GuyNeural`.

### Roadmap / next steps

- Production FCC deployment with hardware-backed attestation when available.
- Supplier credential proofs and compliance gates.
- Milestone escrow, disputes, and partial settlement.
- Stable-value quote conversion using Flare price feeds.
- SDK for autonomous buyer agents.

## Manual Fields Still Needed

1. YouTube URL after uploading `artifacts/video/signalprocure_flare_submission.mp4`.
2. At least one public social link for the DoraHacks profile.
