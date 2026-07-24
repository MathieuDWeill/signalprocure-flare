const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

async function main() {
  const pendingPath = path.join(__dirname, "..", "artifacts", "coston2_purchase_pending.json");
  if (!fs.existsSync(pendingPath)) throw new Error("Missing artifacts/coston2_purchase_pending.json");
  const pending = JSON.parse(fs.readFileSync(pendingPath));
  const resultData = process.env.FCC_RESULT_DATA;
  const actionId = process.env.FCC_ACTION_ID;
  const submissionTag = process.env.FCC_SUBMISSION_TAG || "submit";
  const status = Number(process.env.FCC_STATUS || "1");
  const signature = process.env.FCC_SIGNATURE;
  if (!resultData || !/^0x[0-9a-fA-F]+$/.test(resultData)) throw new Error("Set FCC_RESULT_DATA to exact ActionResult.Data bytes");
  if (!actionId || !/^0x[0-9a-fA-F]{64}$/.test(actionId)) throw new Error("Set FCC_ACTION_ID");
  if (!signature || !/^0x[0-9a-fA-F]+$/.test(signature)) throw new Error("Set FCC_SIGNATURE");

  const [relayer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  if (network.chainId !== 114n) throw new Error(`Expected Coston2 chainId 114, got ${network.chainId}`);
  const escrow = await ethers.getContractAt("SignalProcureEscrow", pending.escrow, relayer);
  const decoded = ethers.AbiCoder.defaultAbiCoder().decode(
    ["uint256","address","address","address","uint256","address","bytes32","bytes32","bytes32","uint64"], resultData
  );
  const winner = decoded[5];
  const decisionCommitment = decoded[6];
  const relayTx = await escrow.relayFccDecision(resultData, actionId, submissionTag, status, signature); await relayTx.wait();
  const settleTx = await escrow.settle(pending.purchase_id); await settleTx.wait();
  const purchase = await escrow.purchases(pending.purchase_id);
  if (Number(purchase.state) !== 4) throw new Error(`Expected Settled state 4, got ${purchase.state}`);

  const explorer = "https://coston2-explorer.flare.network/tx/";
  const out = {
    generated_at: new Date().toISOString(), mode: "COSTON2_E2E", chain_id: "114",
    integrity_note: "On-chain transaction evidence. FCC mode/attestation must be described separately and truthfully.",
    escrow: pending.escrow, purchase_id: pending.purchase_id, buyer: pending.buyer, winner,
    token: pending.token, amount: pending.amount, decision_commitment: decisionCommitment, fcc_action_id: actionId, fcc_submission_tag: submissionTag, fcc_status: status,
    txs: { ...pending.txs, relay_decision: relayTx.hash, settle: settleTx.hash },
    explorer: {
      create: explorer + pending.txs.create, fund: explorer + pending.txs.fund,
      request_decision: explorer + pending.txs.request_decision, relay_decision: explorer + relayTx.hash,
      settle: explorer + settleTx.hash
    },
    final_state: "Settled"
  };
  const outPath = path.join(__dirname, "..", "artifacts", "e2e.json");
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
