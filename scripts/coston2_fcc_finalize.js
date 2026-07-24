const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config();

const ROOT = path.join(__dirname, "..");
const FTESTXRP = process.env.FTESTXRP_ADDRESS || "0x0b6A3645c240605887a5532109323A3E12273dc7";
const EXPLORER_TX = "https://coston2-explorer.flare.network/tx/";
const EXPLORER_ADDRESS = "https://coston2-explorer.flare.network/address/";
const FEE_WEI = BigInt(process.env.FEE_WEI || "1000000000000");

const ERC20 = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
];

const INSTRUCTION_SENDER = [
  "function evaluateBids(bytes privatePayload) payable returns (bytes32 instructionId)",
  "function previewTeeId() view returns (address)",
  "function setExtensionId()",
];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
}

function shaCommitment(value) {
  return `0x${crypto.createHash("sha256").update(canonicalJson(value)).digest("hex")}`;
}

async function evidence(provider, tx) {
  const receipt = await tx.wait();
  return evidenceFromReceipt(provider, tx.hash, receipt);
}

async function evidenceFromReceipt(provider, hash, receipt) {
  const block = await provider.getBlock(receipt.blockNumber);
  return {
    hash,
    block_number: Number(receipt.blockNumber),
    timestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
    explorer_url: EXPLORER_TX + hash,
  };
}

async function pollActionResult(baseUrl, instructionId, timeoutMs = 180000) {
  const start = Date.now();
  const clean = baseUrl.replace(/\/$/, "");
  let lastStatus = null;
  while (Date.now() - start < timeoutMs) {
    const res = await fetch(`${clean}/action/result/${instructionId}`);
    lastStatus = res.status;
    if (res.ok) return await res.json();
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  throw new Error(`Timed out polling FCC ActionResult for ${instructionId}; last HTTP status ${lastStatus}`);
}

async function tryActionResult(baseUrl, instructionId) {
  const clean = baseUrl.replace(/\/$/, "");
  const res = await fetch(`${clean}/action/result/${instructionId}`);
  if (!res.ok) return null;
  return await res.json();
}

function instructionIdCandidates(receipt, predicted) {
  const out = [];
  const add = (value) => {
    if (typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value) && !/^0x0+$/.test(value) && !out.includes(value)) {
      out.push(value);
    }
  };
  add(predicted);
  for (const log of receipt.logs) {
    for (const topic of log.topics || []) add(topic);
    const data = (log.data || "0x").slice(2);
    for (let i = 0; i + 64 <= data.length; i += 64) add(`0x${data.slice(i, i + 64)}`);
  }
  return out;
}

async function pollAnyActionResult(baseUrl, candidates, timeoutMs = 180000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    for (const candidate of candidates) {
      const response = await tryActionResult(baseUrl, candidate);
      if (response?.result?.opType || response?.result?.data) {
        return { instructionId: candidate, response };
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  throw new Error(`Timed out polling FCC ActionResult candidates: ${candidates.join(", ")}`);
}

function demoProcurement() {
  const bids = [
    { supplier_id: "Atlas Components", unit_price: 10.8, quantity: 1600, lead_time_days: 14, quality_score: 94, risk_score: 8, supplier_wallet: "0x1111111111111111111111111111111111111111" },
    { supplier_id: "Nova Industrial", unit_price: 10.35, quantity: 1600, lead_time_days: 18, quality_score: 92, risk_score: 10, supplier_wallet: "0x2222222222222222222222222222222222222222" },
    { supplier_id: "Helios Supply", unit_price: 11.1, quantity: 1600, lead_time_days: 10, quality_score: 97, risk_score: 7, supplier_wallet: "0x3333333333333333333333333333333333333333" },
  ];
  const policy = { max_total: 18400, max_lead_time_days: 21, min_quality_score: 90, price_weight: 0.55, quality_weight: 0.25, delivery_weight: 0.15, risk_weight: 0.05 };
  const rfq = {
    id: "RFQ-0042",
    item: "Precision actuator housing",
    quantity: 1600,
    budget_eur: 18400,
    buyer: "Asterion Robotics",
    incoterm: "DAP Niort",
  };
  return { bids, policy, rfq };
}

async function createCompatiblePurchase({ escrow, token, buyer, amount, procurement }) {
  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const deadline = BigInt(now + Number(process.env.DECISION_WINDOW_SECONDS || "3600"));
  const rfqCommitment = shaCommitment(procurement.rfq);
  const bidBundleCommitment = shaCommitment(procurement.bids);

  const allowance = await token.allowance(buyer.address, await escrow.getAddress());
  let approveEvidence = null;
  if (allowance < amount) {
    approveEvidence = await evidence(ethers.provider, await token.approve(await escrow.getAddress(), amount));
  }
  const purchaseId = await escrow.nextPurchaseId();
  const createEvidence = await evidence(ethers.provider, await escrow.createPurchase(FTESTXRP, amount, deadline, rfqCommitment));
  const fundEvidence = await evidence(ethers.provider, await escrow.fund(purchaseId));
  const requestEvidence = await evidence(ethers.provider, await escrow.requestDecision(purchaseId, bidBundleCommitment));
  const purchase = await escrow.purchases(purchaseId);
  return {
    purchase_id: purchaseId.toString(),
    amount: amount.toString(),
    decision_deadline: deadline.toString(),
    rfq_commitment: rfqCommitment,
    bid_bundle_commitment: bidBundleCommitment,
    state_after_request: Number(purchase.state),
    txs: {
      approve: approveEvidence?.hash || null,
      create: createEvidence.hash,
      fund: fundEvidence.hash,
      request_decision: requestEvidence.hash,
    },
    evidence: {
      approve: approveEvidence,
      create: createEvidence,
      fund: fundEvidence,
      request_decision: requestEvidence,
    },
  };
}

async function ensureInstructionSenderExtensionId(instructionSender) {
  try {
    return { teeId: await instructionSender.previewTeeId(), set_extension_id: null };
  } catch (err) {
    const message = String(err?.shortMessage || err?.message || err);
    if (!message.includes("Extension ID is not set")) throw err;
  }
  const setEvidence = await evidence(ethers.provider, await instructionSender.setExtensionId());
  return { teeId: await instructionSender.previewTeeId(), set_extension_id: setEvidence };
}

async function main() {
  const extProxyUrl = process.env.EXT_PROXY_URL;
  if (!extProxyUrl) throw new Error("EXT_PROXY_URL is required");
  const [buyer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  if (network.chainId !== 114n) throw new Error(`Expected Coston2 chainId 114, got ${network.chainId}`);

  const deployment = readJson(path.join(ROOT, "artifacts", "deployment.json"));
  const fcc = readJson(path.join(ROOT, "artifacts", "fcc_extension_pending.json"));
  const priorPendingPath = path.join(ROOT, "artifacts", "coston2_purchase_pending.json");
  const priorPending = fs.existsSync(priorPendingPath) ? readJson(priorPendingPath) : null;
  const officialPurchasePath = path.join(ROOT, "artifacts", "coston2_purchase_official_fcc.json");
  const priorOfficial = fs.existsSync(officialPurchasePath) ? readJson(officialPurchasePath) : null;

  const escrow = await ethers.getContractAt("SignalProcureEscrow", deployment.signalprocure_escrow, buyer);
  const token = new ethers.Contract(FTESTXRP, ERC20, buyer);
  const instructionSender = new ethers.Contract(fcc.instruction_sender, INSTRUCTION_SENDER, buyer);
  const procurement = demoProcurement();
  const canonicalBidCommitment = shaCommitment(procurement.bids);
  const amount = BigInt(process.env.DEMO_FTESTXRP_AMOUNT || "100000");

  const priorCompatibility = priorPending ? {
    purchase_id: priorPending.purchase_id,
    on_chain_bid_bundle_commitment: priorPending.bid_bundle_commitment,
    canonical_private_bid_commitment: canonicalBidCommitment,
    compatible: priorPending.bid_bundle_commitment === canonicalBidCommitment,
  } : null;

  let active;
  if (priorOfficial) {
    active = priorOfficial;
  } else if (priorCompatibility?.compatible) {
    active = priorPending;
  } else {
    const created = await createCompatiblePurchase({ escrow, token, buyer, amount, procurement });
    active = {
      generated_at: new Date().toISOString(),
      mode: "COSTON2_OFFICIAL_FCC_COMPATIBLE_PURCHASE",
      chain_id: "114",
      buyer: buyer.address,
      escrow: deployment.signalprocure_escrow,
      token: FTESTXRP,
      token_symbol: await token.symbol(),
      token_decimals: Number(await token.decimals()),
      ...created,
    };
    writeJson(officialPurchasePath, active);
  }

  const purchase = await escrow.purchases(active.purchase_id);
  if (Number(purchase.state) !== 2) throw new Error(`Expected active purchase state DecisionRequested (2), got ${purchase.state}`);
  const purchaseContext = {
    contract_addr: deployment.signalprocure_escrow,
    buyer: purchase.buyer,
    token: purchase.token,
    amount: purchase.amount.toString(),
    rfq_commitment: purchase.rfqCommitment,
    decision_deadline: purchase.decisionDeadline.toString(),
  };
  const privatePayload = {
    purchase_id: Number(active.purchase_id),
    bid_bundle_commitment: active.bid_bundle_commitment,
    bids: procurement.bids,
    policy: procurement.policy,
    purchase_context: purchaseContext,
  };
  const payloadBytes = ethers.toUtf8Bytes(canonicalJson(privatePayload));

  const instructionSenderSetup = await ensureInstructionSenderExtensionId(instructionSender);
  const teeId = instructionSenderSetup.teeId;
  const submitTx = await instructionSender.evaluateBids(payloadBytes, { value: FEE_WEI });
  const submitReceipt = await submitTx.wait();
  const submitEvidence = await evidenceFromReceipt(ethers.provider, submitTx.hash, submitReceipt);
  const predictedInstructionId = await instructionSender.evaluateBids.staticCall(payloadBytes, { value: FEE_WEI }).catch(() => null);
  const candidates = instructionIdCandidates(submitReceipt, predictedInstructionId);
  const polled = await pollAnyActionResult(extProxyUrl, candidates);
  const actionResponse = polled.response;
  if (!actionResponse.result) throw new Error("FCC ActionResult response missing result");
  if (Number(actionResponse.result.status) !== 1) {
    throw new Error(`FCC ActionResult failed with status ${actionResponse.result.status}: ${actionResponse.result.log || ""}`);
  }

  const resultData = actionResponse.result.data;
  const decoded = ethers.AbiCoder.defaultAbiCoder().decode(
    ["uint256", "address", "address", "address", "uint256", "address", "bytes32", "bytes32", "bytes32", "uint64"],
    resultData
  );
  const supplier = ethers.getAddress(decoded[5]);
  const supplierBefore = await token.balanceOf(supplier);
  const relayTx = await escrow.relayFccDecision(
    resultData,
    actionResponse.result.id,
    actionResponse.result.submissionTag,
    actionResponse.result.status,
    actionResponse.signature
  );
  const relayEvidence = await evidence(ethers.provider, relayTx);
  const settleTx = await escrow.settle(active.purchase_id);
  const settleEvidence = await evidence(ethers.provider, settleTx);
  const supplierAfter = await token.balanceOf(supplier);
  const finalPurchase = await escrow.purchases(active.purchase_id);

  const out = {
    generated_at: new Date().toISOString(),
    status: Number(finalPurchase.state) === 4 ? "SETTLED" : "NOT_SETTLED",
    chain_id: "114",
    ext_proxy_url: extProxyUrl,
    signalprocure_escrow: deployment.signalprocure_escrow,
    signalprocure_escrow_explorer: EXPLORER_ADDRESS + deployment.signalprocure_escrow,
    original_purchase_compatibility: priorCompatibility,
    purchase_id: active.purchase_id,
    instruction_sender: fcc.instruction_sender,
    extension_id: fcc.extension_id,
    tee_id: teeId,
    tee_signer: await escrow.teeSigner(),
    fcc_action_result: {
      predicted_instruction_id: predictedInstructionId,
      polled_instruction_id: polled.instructionId,
      instruction_id_candidate_count: candidates.length,
      result_id: actionResponse.result.id,
      submission_tag: actionResponse.result.submissionTag,
      status: actionResponse.result.status,
      data: resultData,
      signature: actionResponse.signature,
      proxy_signature: actionResponse.proxySignature,
    },
    confidential_decision_public_fields: {
      supplier,
      decision_commitment: decoded[6],
      rfq_commitment: decoded[7],
      bid_bundle_commitment: decoded[8],
    },
    ftestxrp_amount_raw: active.amount,
    supplier_balance_before_raw: supplierBefore.toString(),
    supplier_balance_after_raw: supplierAfter.toString(),
    supplier_balance_delta_raw: (supplierAfter - supplierBefore).toString(),
    final_state_numeric: Number(finalPurchase.state),
    final_state: Number(finalPurchase.state) === 4 ? "Settled" : String(finalPurchase.state),
    txs: {
      purchase: active.txs,
      set_extension_id: instructionSenderSetup.set_extension_id?.hash || null,
      submit_instruction: submitEvidence.hash,
      relay_fcc_decision: relayEvidence.hash,
      settle: settleEvidence.hash,
    },
    evidence: {
      purchase: active.evidence,
      set_extension_id: instructionSenderSetup.set_extension_id,
      submit_instruction: submitEvidence,
      relay_fcc_decision: relayEvidence,
      settle: settleEvidence,
    },
  };
  writeJson(path.join(ROOT, "artifacts", "coston2_fcc_final_evidence.json"), out);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
