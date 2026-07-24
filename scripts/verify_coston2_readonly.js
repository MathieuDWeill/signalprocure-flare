const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");
require("dotenv").config();

const ROOT = path.resolve(__dirname, "..");
const EVIDENCE = path.join(ROOT, "artifacts", "coston2_fcc_final_evidence.json");
const OUT = path.join(ROOT, "artifacts", "coston2_readonly_verification.json");

const ESCROW_ABI = [
  "function teeSigner() view returns (address)",
  "function nextPurchaseId() view returns (uint256)",
  "function purchases(uint256) view returns (address buyer,address token,uint256 amount,uint64 decisionDeadline,bytes32 rfqCommitment,bytes32 bidBundleCommitment,address winningSupplier,bytes32 decisionCommitment,uint8 state)",
];

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
];

const stateName = (value) => (
  ["Created", "Funded", "DecisionRequested", "Awarded", "Settled", "Cancelled"][Number(value)] || `Unknown(${value})`
);

async function main() {
  const ev = JSON.parse(fs.readFileSync(EVIDENCE, "utf8"));
  const rpc = process.env.COSTON2_RPC_URL || "https://coston2-api.flare.network/ext/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpc, 114);
  const network = await provider.getNetwork();
  if (network.chainId !== 114n) throw new Error(`Expected chainId 114, got ${network.chainId}`);

  const escrowAddress = ev.signalprocure_escrow;
  const purchaseId = BigInt(ev.purchase_id);
  const supplier = ev.confidential_decision_public_fields.supplier;
  const escrow = new ethers.Contract(escrowAddress, ESCROW_ABI, provider);

  const [escrowCode, teeSigner, nextPurchaseId, purchase] = await Promise.all([
    provider.getCode(escrowAddress),
    escrow.teeSigner(),
    escrow.nextPurchaseId(),
    escrow.purchases(purchaseId),
  ]);

  const token = new ethers.Contract(purchase.token, ERC20_ABI, provider);
  const [tokenSymbol, tokenDecimals, supplierBalance] = await Promise.all([
    token.symbol(),
    token.decimals(),
    token.balanceOf(supplier),
  ]);

  const receiptEntries = {
    approve: ev.txs.purchase.approve,
    create: ev.txs.purchase.create,
    fund: ev.txs.purchase.fund,
    request_decision: ev.txs.purchase.request_decision,
    submit_instruction: ev.txs.submit_instruction,
    relay_fcc_decision: ev.txs.relay_fcc_decision,
    settle: ev.txs.settle,
  };
  const receipts = {};
  for (const [name, tx] of Object.entries(receiptEntries)) {
    const receipt = await provider.getTransactionReceipt(tx);
    receipts[name] = receipt ? {
      hash: receipt.hash,
      block_number: receipt.blockNumber,
      status: receipt.status,
      from: receipt.from,
      to: receipt.to,
    } : null;
  }

  const checks = {
    chain_id_114: network.chainId === 114n,
    escrow_code_exists: escrowCode && escrowCode !== "0x",
    purchase_1_exists: nextPurchaseId > purchaseId,
    tee_signer_matches: teeSigner.toLowerCase() === ev.tee_signer.toLowerCase(),
    final_state_settled: Number(purchase.state) === 4,
    supplier_matches: purchase.winningSupplier.toLowerCase() === supplier.toLowerCase(),
    amount_matches: purchase.amount.toString() === ev.ftestxrp_amount_raw,
    supplier_balance_observes_settlement: supplierBalance >= BigInt(ev.supplier_balance_after_raw),
    relay_receipt_exists: receipts.relay_fcc_decision?.status === 1,
    settlement_receipt_exists: receipts.settle?.status === 1,
  };

  const out = {
    generated_at: new Date().toISOString(),
    mode: "READ_ONLY_COSTON2_RPC_VERIFICATION",
    rpc_chain_id: network.chainId.toString(),
    latest_block: await provider.getBlockNumber(),
    escrow: escrowAddress,
    escrow_code_bytes: (escrowCode.length - 2) / 2,
    purchase_id: ev.purchase_id,
    tee_signer_on_chain: teeSigner,
    tee_signer_expected: ev.tee_signer,
    purchase: {
      buyer: purchase.buyer,
      token: purchase.token,
      amount_raw: purchase.amount.toString(),
      decision_deadline: purchase.decisionDeadline.toString(),
      rfq_commitment: purchase.rfqCommitment,
      bid_bundle_commitment: purchase.bidBundleCommitment,
      winning_supplier: purchase.winningSupplier,
      decision_commitment: purchase.decisionCommitment,
      state_numeric: Number(purchase.state),
      state: stateName(purchase.state),
    },
    supplier_balance: {
      supplier,
      token_symbol: tokenSymbol,
      token_decimals: Number(tokenDecimals),
      balance_raw: supplierBalance.toString(),
      expected_after_raw: ev.supplier_balance_after_raw,
    },
    receipts,
    checks,
    ok: Object.values(checks).every(Boolean),
  };

  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  if (!out.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
