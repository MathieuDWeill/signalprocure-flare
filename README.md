# SignalProcure

Private procurement infrastructure for AI agents on Flare.

Private supplier bids.
Verifiable confidential decisions.
Interoperable XRP settlement.

SignalProcure lets a buyer or autonomous purchasing agent commit an RFQ, keep supplier bids private, verify the confidential award on-chain, and settle the winning supplier with FTestXRP on Coston2.

## Verified on Coston2

SignalProcure was demonstrated using the official Flare Confidential Compute simulated-TEE developer workflow connected to real Coston2.

| Item | Evidence |
| --- | --- |
| Network | Coston2, chainId `114` |
| Escrow | [`0x33145C082811c5E88ce055DAD816aE540a89da94`](https://coston2-explorer.flare.network/address/0x33145C082811c5E88ce055DAD816aE540a89da94) |
| FCC extension | `0x0000000000000000000000000000000000000000000000000000000000010098` |
| InstructionSender | [`0xb5E81b755A275519759A15CE31BD51382691A0A8`](https://coston2-explorer.flare.network/address/0xb5E81b755A275519759A15CE31BD51382691A0A8) |
| TEE signer | `0x0d4c55998b3F9852E0F04A8a449D03B27d4598Fe` |
| Purchase | `1` |
| FCC relay | [`0x234033dd681cda44ab97bb328c8d62cf9f515ac5b2ebfe6052b8bb17dca639b8`](https://coston2-explorer.flare.network/tx/0x234033dd681cda44ab97bb328c8d62cf9f515ac5b2ebfe6052b8bb17dca639b8) |
| Settlement | [`0xba3a663497b35bfa5978fc30bc85c65c4d08441cb300cf4a0ca200f70474e103`](https://coston2-explorer.flare.network/tx/0xba3a663497b35bfa5978fc30bc85c65c4d08441cb300cf4a0ca200f70474e103) |
| Final state | `Settled` |

Canonical evidence is stored in [`artifacts/coston2_fcc_final_evidence.json`](artifacts/coston2_fcc_final_evidence.json). A read-only RPC verification snapshot is stored in [`artifacts/coston2_readonly_verification.json`](artifacts/coston2_readonly_verification.json).

## The Problem

Procurement depends on competition, but supplier bids expose margins, pricing strategy, delivery constraints, and buyer budgets. Public blockchains provide settlement transparency, but they are a poor place to publish raw bid data. Traditional procurement platforms protect confidentiality, but the final award and settlement still depend on trusting the platform operator.

## The Solution

SignalProcure separates private evaluation from public verification:

1. The buyer commits an RFQ on-chain.
2. Supplier bid data is handled through Flare Confidential Compute.
3. The FCC workflow returns a signed `ActionResult` with only the public decision fields.
4. `SignalProcureEscrow` verifies the FCC signer and the full purchase context on-chain.
5. The supplier is settled in FTestXRP.

## Why Flare

Flare gives the project the three primitives the workflow needs:

- Flare Confidential Compute for private policy evaluation.
- FlareContractRegistry and FTSOv2 for protocol-native XRP/USD reference data.
- FAssets-compatible settlement design, demonstrated on Coston2 with FTestXRP.

## 90-Second Demo

The frozen submission video is [`artifacts/video/signalprocure_flare_submission.mp4`](artifacts/video/signalprocure_flare_submission.mp4).

Video manifest: [`artifacts/video/video_manifest.json`](artifacts/video/video_manifest.json).
Thumbnail: [`artifacts/video/thumbnail.png`](artifacts/video/thumbnail.png).

## How It Works

```text
Buyer or AI agent
  -> RFQ commitment
  -> private supplier bid bundle
  -> official FCC simulated-TEE developer workflow
  -> signed ActionResult
  -> on-chain signature/context verification
  -> FTestXRP supplier settlement
```

The escrow verifies that the FCC-signed payload binds the chain ID, escrow address, buyer, token, amount, purchase ID, winning supplier, RFQ commitment, bid-bundle commitment, and decision deadline. A valid signature for another purchase, amount, contract, or commitment is rejected.

## Confidentiality Model

Public Coston2 state contains commitments and final settlement facts, not raw losing bids. The demo proves the award path and settlement path; it does not claim production hardware confidentiality.

Honest FCC scope:

- Blockchain transactions are real Coston2 transactions.
- FCC extension registration, instruction submission, `ActionResult`, and on-chain verification are real.
- TEE hardware attestation is simulated in the official developer workflow used for the hackathon.

## Verified Coston2 Execution

Purchase `1` completed end to end:

- FTestXRP amount: `100000` raw units.
- Supplier: `0x3333333333333333333333333333333333333333`.
- Supplier balance delta: `0 -> 100000` raw FTestXRP.
- FCC relay block: `33215544`.
- Settlement block: `33215546`.
- Final state: `Settled`.

Run the read-only verifier:

```bash
npm run verify:coston2
```

This does not send a transaction. It checks code at the escrow address, purchase `1`, on-chain TEE signer, supplier balance, and transaction receipts.

## Flare Confidential Compute Integration

The FCC result follows the current `ActionResult` signing pattern used by the official scaffold:

- `ActionResult.Data` contains the public award and purchase context.
- The signed digest is domain-separated with `TEE_ACTION_RESULT` and Coston2 chain ID.
- The escrow recovers the signer and compares it with the initialized FCC simulated-TEE signer.

This is intentionally fail-closed. An earlier purchase, `0`, used a non-canonical bid-bundle commitment and was intentionally left unfinalized when the FCC handler rejected it. The verification was not weakened to make that transaction succeed. Purchase `1` used the canonical commitment and completed successfully.

## Interoperable Asset Settlement

The Coston2 run settled with FTestXRP at `0x0b6A3645c240605887a5532109323A3E12273dc7`. The escrow accepts ERC-20 settlement assets and is designed to map the same procurement workflow to FXRP/FAssets-compatible settlement on Flare.

## Security Model

Important protections covered by tests:

- Signer must be initialized from FCC identity evidence.
- FCC result must match chain, contract, purchase, buyer, token, amount, commitments, supplier, and deadline.
- Replays are rejected by state transitions.
- Wrong signer, wrong status, malformed payloads, and substituted fields revert.
- Settlement and refund paths use a reentrancy guard and safe ERC-20 calls.

This is hackathon software, not audited production infrastructure.

## Architecture

```text
contracts/SignalProcureEscrow.sol
  verifies FCC ActionResult and releases settlement asset

fcc_extension/
  deterministic procurement scoring and FCC handler payload logic

app/
  API, local UI, and procurement core

scripts/
  local E2E, Coston2 deployment, FCC flow, read-only verification

artifacts/
  canonical Coston2 evidence, video, submission materials
```

## Reproduce Locally

Install dependencies:

```bash
npm install
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Run tests:

```bash
npm run compile
npm run test:contracts
python -m pytest -q
npm run e2e:local
```

Read-only Coston2 checks:

```bash
npm run preflight:coston2
npm run wallet:status
npm run verify:coston2
```

Do not run `npm run e2e:coston2` unless you intentionally want to execute the live Coston2 workflow again.

## Repository Structure

- `contracts/` - Solidity escrow and Flare interfaces.
- `fcc_extension/` - FCC-compatible handler core and result schema.
- `app/` - FastAPI, Streamlit, and procurement policy code.
- `scripts/` - deployment, E2E, preflight, and verification tooling.
- `test/` and `tests/` - Solidity and Python tests.
- `docs/` - architecture, threat model, judge notes.
- `artifacts/` - evidence, generated manifests, and final submission copy.

## What Was Built During the Hackathon

- Coston2 `SignalProcureEscrow` deployment.
- FCC `ActionResult` verification in Solidity.
- Official FCC simulated-TEE developer workflow integration.
- Private bid commitment semantics and fail-closed handler checks.
- FTestXRP settlement path.
- Coston2 evidence capture and read-only verification.
- Final demo video and DoraHacks submission materials.

Prior concept reused: the general procurement-agent product thesis and sourcing workflow.

## Known Limitations

- The hackathon FCC run uses simulated TEE attestation, not hardware-backed attestation.
- Supplier identities and bid data are synthetic.
- No dispute resolution, milestone escrow, or production access-control system is included.
- The repository is not audited.
- The final MP4 is about 8.6 MB; it is included in `artifacts/video/` for review convenience.

## Roadmap

- Production FCC deployment with hardware attestation when generally available.
- Supplier credential proofs and compliance screening.
- Milestone-based settlement and dispute workflows.
- Stable-value quote conversion with Flare price feeds.
- Buyer-agent SDK for autonomous sourcing flows.
