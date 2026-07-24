# SignalProcure

## Selected Bounties

- Confidential Compute Apps
- Interoperable Asset Products

## Short Product Description

SignalProcure is private procurement infrastructure for AI agents on Flare. It lets a buyer commit an RFQ, evaluate supplier bids through Flare Confidential Compute, verify the confidential award on-chain, and settle the winning supplier with an XRP-compatible asset.

Private supplier bids. Verifiable confidential decisions. Interoperable XRP settlement.

## Target User

Procurement teams, sourcing platforms, treasury teams, and autonomous purchasing agents that need competitive supplier bidding without publishing raw commercial terms on-chain.

## Demo / Video

Final demo video: `artifacts/video/signalprocure_flare_submission.mp4`
Thumbnail: `artifacts/video/thumbnail.png`
Video manifest: `artifacts/video/video_manifest.json`

## GitHub

Public repository URL: `https://github.com/MathieuDWeill/signalprocure-flare`

## How Flare Is Used

SignalProcure was demonstrated using the official Flare Confidential Compute simulated-TEE developer workflow connected to real Coston2.

- **Flare Confidential Compute:** the procurement decision path uses FCC extension registration, instruction submission, FCC `ActionResult`, simulated-TEE signing identity, and on-chain signature verification.
- **Coston2:** the escrow deployment, procurement lifecycle, FCC relay, and supplier settlement are real Coston2 transactions.
- **FTestXRP / FAssets-compatible settlement:** the winning supplier was settled in FTestXRP on Coston2. The escrow is asset-generic and designed for FXRP-compatible settlement.
- **FTSOv2:** the contract resolves FtsoV2 through FlareContractRegistry and exposes an XRP/USD reference price read.

Honest FCC scope: TEE hardware attestation is simulated in this developer mode. The Coston2 transactions and FCC `ActionResult` path are real.

## Deployment Details

| Item | Value |
| --- | --- |
| Network | Coston2, chainId `114` |
| SignalProcureEscrow | `0x33145C082811c5E88ce055DAD816aE540a89da94` |
| Escrow explorer | `https://coston2-explorer.flare.network/address/0x33145C082811c5E88ce055DAD816aE540a89da94` |
| FCC extension ID | `0x0000000000000000000000000000000000000000000000000000000000010098` |
| InstructionSender | `0xb5E81b755A275519759A15CE31BD51382691A0A8` |
| TEE signer | `0x0d4c55998b3F9852E0F04A8a449D03B27d4598Fe` |
| Purchase ID | `1` |
| Settlement token | FTestXRP `0x0b6A3645c240605887a5532109323A3E12273dc7` |
| Settlement amount | `100000` raw FTestXRP |
| Supplier | `0x3333333333333333333333333333333333333333` |
| Supplier balance delta | `0 -> 100000` raw FTestXRP |
| Final state | `Settled` |

Key transactions:

- Purchase create: `https://coston2-explorer.flare.network/tx/0xacc43b74aa642898e6c3501edd481d1e92c0ee546819b085fefa35b99aea2c15`
- Purchase fund: `https://coston2-explorer.flare.network/tx/0x95e30cf4077ff436a43537ee38dcba1257a673c0ef7c8798f859e967bc46ca29`
- Decision request: `https://coston2-explorer.flare.network/tx/0xe0916368fe027efe8c40deb45dce3db2cd299e3678499074b7c9d70a39689096`
- FCC instruction submit: `https://coston2-explorer.flare.network/tx/0x7bf07fd858370d6af6586182e8573e745e579d4cd3590625afc4feee2618115d`
- FCC decision relay: `https://coston2-explorer.flare.network/tx/0x234033dd681cda44ab97bb328c8d62cf9f515ac5b2ebfe6052b8bb17dca639b8`
- Supplier settlement: `https://coston2-explorer.flare.network/tx/0xba3a663497b35bfa5978fc30bc85c65c4d08441cb300cf4a0ca200f70474e103`

Canonical evidence:

- `artifacts/coston2_fcc_final_evidence.json`
- `artifacts/coston2_readonly_verification.json`

## What Was Newly Built

- Flare-specific `SignalProcureEscrow` contract.
- FCC `ActionResult` verification in Solidity.
- Official FCC simulated-TEE developer workflow integration on Coston2.
- Private bid commitment model and canonical commitment verification.
- Fail-closed FCC handler semantics.
- FTestXRP supplier settlement path.
- Coston2 evidence recorder and read-only verifier.
- Local API/UI, policy engine, tests, demo video, and judge documentation.

Prior concept reused: the general procurement-agent product thesis and sourcing workflow.

## Traction / Testing Statement

No production users or commercial traction are claimed. The submission is backed by automated local tests and real Coston2 execution evidence:

- Solidity tests: 21 passing.
- Python tests: 9 passing.
- Local cryptographic E2E: passing.
- Coston2 preflight: passing.
- Read-only Coston2 verification: passing.
- Final video validation: 76.49s, 1920x1080, H.264, AAC, Edge TTS voice `en-US-GuyNeural`.

## Technical Note: Purchase 0

An earlier purchase, `0`, used a non-canonical bid-bundle commitment and was intentionally left unfinalized when the FCC handler rejected it. The verification was not weakened to make the transaction succeed. Purchase `1` uses the canonical commitment and completed successfully. This demonstrates fail-closed behavior.

## Roadmap

- Production FCC deployment with hardware attestation when available.
- Supplier credential proofs and compliance gates.
- Milestone escrow, disputes, and partial settlement.
- Stable-value quote conversion using Flare price feeds.
- SDK for autonomous buyer agents.
