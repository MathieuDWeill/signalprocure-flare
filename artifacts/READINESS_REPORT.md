# SignalProcure Readiness Report

Generated: 2026-07-24

## Status

**NOT READY for live Coston2/FCC submission yet.**

The repository is locally demonstrable and the Coston2 protocol preflight succeeds, but no funded deployer key, TEE signer, FCC scaffold run, Coston2 deployment transaction, or FTestXRP settlement transaction was available in this workspace. No live deployment or FCC proof is claimed.

## Commands Executed

| Command | Status | Evidence |
|---|---|---|
| `npm install --no-audit --no-fund` | PASS | Installed 591 npm packages. |
| `npm run compile` | PASS | Hardhat compiled Solidity 0.8.27 with optimizer + `viaIR`. |
| `.venv312/bin/python -m pytest -q` | PASS | 8 passed. |
| `npm run test:contracts` | PASS | 18 passed. |
| `npm run e2e:local` | PASS | Wrote `artifacts/local_e2e.json`; mode is `LOCAL_HARDHAT_CRYPTOGRAPHIC_E2E`. |
| `npm run preflight:coston2` | PASS | chainId `114`, latest checked block `33207007`, registry `0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019`, FtsoV2 `0xC4e9c78EA53db782E28f28Fdf80BaF59336B304d`, FTestXRP `0x0b6A3645c240605887a5532109323A3E12273dc7`, symbol `FTestXRP`, decimals `6`. |
| `npm run deploy:coston2` | BLOCKED | Failed before broadcast: missing `TEE_SIGNER_ADDRESS`. No deployment transaction was created. |
| `./scripts/readiness.sh` | PASS | Re-ran Python tests, compile, and contract tests; reported deployment artifact `LOCAL ONLY`. |
| `python scripts/generate_provenance.py` | PASS | Wrote `artifacts/SOURCE_PROVENANCE.json`. |
| `python scripts/generate_submission_bundle.py` | PASS | Wrote `artifacts/DORAHACKS_FINAL.md` with local-only placeholders where live evidence is absent. |

## Requirement Matrix

| Requirement | Status | Evidence |
|---|---|---|
| Buyer creates procurement request | PASS | Local E2E creates purchase; `artifacts/local_e2e.json` tx `create`. |
| Buyer funds escrow | PASS | Local E2E funds mock FXRP escrow; `artifacts/local_e2e.json` tx `fund`. |
| Suppliers submit private bids | PARTIAL | FCC handler core accepts private payload and tests confirm losing bid fields are not returned; no official FCC scaffold run was available. |
| Confidential computation evaluates bids | PARTIAL | Deterministic evaluator tested locally; FCC production/simulated Coston2 execution not completed. |
| Only winning decision revealed | PASS locally | Python FCC-core tests verify result omits raw bid prices and losing terms. |
| FCC-compatible ActionResult signature verified on-chain | PASS locally | Contract tests and local E2E verify `TEE_ACTION_RESULT` domain-separated ActionResult signature reconstruction. |
| Replay rejected | PASS | Contract test: replay of accepted result reverts. |
| Wrong chainId rejected | PASS | Contract test signs for chainId 114 on Hardhat and reverts. |
| Wrong contract rejected | PASS | Contract test binds `contractAddr`. |
| Wrong purchase rejected | PASS | Contract test for wrong purchase ID reverts. |
| Altered amount rejected | PASS | Contract test substitutes amount and reverts. |
| Altered winner rejected | PASS | Contract test zero winner reverts. |
| Altered commitments rejected | PASS | Contract test alters bid commitment and reverts. |
| Expired decision rejected | PASS | Contract test advances time beyond deadline and reverts. |
| Double settlement rejected | PASS | Contract test second settlement reverts. |
| Refund path works | PASS | Contract test refunds after deadline. |
| Unauthorized caller rejected | PASS | Contract test covers fund, request, and cancel. |
| ERC20 failure handled | PASS | Mock ERC20 false-return paths revert with `TransferFailed`. |
| Malformed ActionResult.Data rejected | PASS | Contract test malformed bytes revert. |
| FTSOv2 registry resolution | PASS | Contract test uses mock registry; Coston2 preflight resolves real FtsoV2. |
| FTestXRP Coston2 detected | PASS | Preflight detected token symbol and decimals at official Coston2 address. |
| Coston2 contract deployed | BLOCKED | Missing `.env` with `DEPLOYER_PRIVATE_KEY` and `TEE_SIGNER_ADDRESS`. No `artifacts/deployment.json`. |
| Real Coston2 purchase/fund/request | BLOCKED | Requires deployment and funded FTestXRP wallet. No `artifacts/coston2_purchase_pending.json`. |
| Real FCC or simulated-TEE Coston2 result | BLOCKED | Requires official FCC scaffold, proxy/indexer credentials/tunnel, and signer. No FCC result artifact. |
| Real Coston2 relay/settlement | BLOCKED | Requires FCC result and funded deployment. No `artifacts/e2e.json`. |

## FCC Mode

Current completed mode: **LOCAL HARDHAT CRYPTOGRAPHIC E2E ONLY**.

This is not FCC evidence and not Coston2 evidence. The documented next acceptable hackathon path is Flare's **local simulated TEE against real Coston2** mode, labelled exactly as simulated TEE.

## Important Artifacts

| Path | Meaning |
|---|---|
| `artifacts/local_e2e.json` | Local Hardhat create/fund/request/relay/settle proof. Not FCC/Coston2. |
| `artifacts/SOURCE_PROVENANCE.json` | SHA-256 source manifest. |
| `artifacts/DORAHACKS_FINAL.md` | Submission draft with deployment placeholders. |
| `docs/FCC_COSTON2_RUNBOOK.md` | Manual FCC + Coston2 finalization path. |
| `docs/JUDGE_RUNBOOK.md` | 90-second judge flow. |
| `docs/JUDGE_FAQ.md` | Red-team answers and limitations. |

## Manual Action Required

1. Create `.env` from `.env.example`.
2. Set `DEPLOYER_PRIVATE_KEY` for a disposable funded Coston2 wallet.
3. Set `TEE_SIGNER_ADDRESS` to the signer actually used by the official FCC extension or documented simulated-TEE flow.
4. Fund the wallet with C2FLR and FTestXRP from the official Coston2 faucet.
5. Run `npm run deploy:coston2`.
6. Run `npm run prepare:coston2`.
7. Run the official Flare FCC scaffold in simulated-TEE-on-real-Coston2 mode or a real TEE deployment, using `fcc_extension/handler_core.py` for the private computation.
8. Export exact FCC `ActionResult.Data`, action ID, submission tag, status, and signature.
9. Run `npm run finalize:coston2`.
10. Re-run `./scripts/readiness.sh`, `python scripts/generate_provenance.py`, and update this report with real deployment/e2e artifacts.

## Remaining Risks

1. FCC integration is not completed in-repo; the official scaffold still has to be wired and executed.
2. Coston2 proof depends on externally supplied secrets, faucet assets, and FCC proxy/indexer setup.
3. The escrow trusts a configured `teeSigner`; production should bind signer validity to FCC registry/attestation semantics when those interfaces stabilize.
