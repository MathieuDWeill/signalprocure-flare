from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "artifacts" / "coston2_fcc_final_evidence.json"
OUT = ROOT / "artifacts" / "DORAHACKS_FINAL.md"


def main() -> None:
    ev = json.loads(EVIDENCE.read_text())
    supplier = ev["confidential_decision_public_fields"]["supplier"]
    body = f"""# SignalProcure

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

Public repository URL: `<ADD_PUBLIC_GITHUB_URL>`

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
| Network | Coston2, chainId `{ev["chain_id"]}` |
| SignalProcureEscrow | `{ev["signalprocure_escrow"]}` |
| Escrow explorer | `{ev["signalprocure_escrow_explorer"]}` |
| FCC extension ID | `{ev["extension_id"]}` |
| InstructionSender | `{ev["instruction_sender"]}` |
| TEE signer | `{ev["tee_signer"]}` |
| Purchase ID | `{ev["purchase_id"]}` |
| Settlement token | FTestXRP `0x0b6A3645c240605887a5532109323A3E12273dc7` |
| Settlement amount | `{ev["ftestxrp_amount_raw"]}` raw FTestXRP |
| Supplier | `{supplier}` |
| Supplier balance delta | `{ev["supplier_balance_before_raw"]} -> {ev["supplier_balance_after_raw"]}` raw FTestXRP |
| Final state | `{ev["final_state"]}` |

Key transactions:

- Purchase create: `{ev["evidence"]["purchase"]["create"]["explorer_url"]}`
- Purchase fund: `{ev["evidence"]["purchase"]["fund"]["explorer_url"]}`
- Decision request: `{ev["evidence"]["purchase"]["request_decision"]["explorer_url"]}`
- FCC instruction submit: `{ev["evidence"]["submit_instruction"]["explorer_url"]}`
- FCC decision relay: `{ev["evidence"]["relay_fcc_decision"]["explorer_url"]}`
- Supplier settlement: `{ev["evidence"]["settle"]["explorer_url"]}`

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
"""
    OUT.write_text(body)
    print(OUT)


if __name__ == "__main__":
    main()
