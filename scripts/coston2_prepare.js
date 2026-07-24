const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const FTESTXRP = "0x0b6A3645c240605887a5532109323A3E12273dc7";
const ERC20 = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)"
];

async function main() {
  const deploymentPath = path.join(__dirname, "..", "artifacts", "deployment.json");
  if (!fs.existsSync(deploymentPath)) throw new Error("Missing artifacts/deployment.json; deploy first");
  const deployment = JSON.parse(fs.readFileSync(deploymentPath));
  const [buyer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  if (network.chainId !== 114n) throw new Error(`Expected Coston2 chainId 114, got ${network.chainId}`);

  const escrow = await ethers.getContractAt("SignalProcureEscrow", deployment.signalprocure_escrow, buyer);
  const token = new ethers.Contract(FTESTXRP, ERC20, buyer);
  const amount = BigInt(process.env.DEMO_FTESTXRP_AMOUNT || "100000"); // 0.1 FTestXRP by default (6 decimals)
  const balance = await token.balanceOf(buyer.address);
  if (balance < amount) throw new Error(`Insufficient FTestXRP. Need ${amount}, have ${balance}. Use the Coston2 faucet.`);

  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const deadline = BigInt(now + Number(process.env.DECISION_WINDOW_SECONDS || "3600"));
  const rfqCommitment = ethers.keccak256(ethers.toUtf8Bytes(process.env.RFQ_COMMITMENT_SEED || "SignalProcure|RFQ-0042|Coston2"));
  const bidBundleCommitment = ethers.keccak256(ethers.toUtf8Bytes(process.env.BID_BUNDLE_COMMITMENT_SEED || "SignalProcure|private-bids|Coston2"));

  const allowance = await token.allowance(buyer.address, deployment.signalprocure_escrow);
  let approveHash = null;
  if (allowance < amount) {
    const tx = await token.approve(deployment.signalprocure_escrow, amount);
    approveHash = tx.hash;
    await tx.wait();
  }
  const purchaseId = await escrow.nextPurchaseId();
  const createTx = await escrow.createPurchase(FTESTXRP, amount, deadline, rfqCommitment); await createTx.wait();
  const fundTx = await escrow.fund(purchaseId); await fundTx.wait();
  const requestTx = await escrow.requestDecision(purchaseId, bidBundleCommitment); await requestTx.wait();

  const out = {
    generated_at: new Date().toISOString(), mode: "COSTON2_AWAITING_FCC_DECISION", chain_id: "114",
    buyer: buyer.address, purchase_id: purchaseId.toString(), escrow: deployment.signalprocure_escrow,
    token: FTESTXRP, token_symbol: await token.symbol(), token_decimals: Number(await token.decimals()), amount: amount.toString(),
    decision_deadline: deadline.toString(), rfq_commitment: rfqCommitment, bid_bundle_commitment: bidBundleCommitment,
    txs: { approve: approveHash, create: createTx.hash, fund: fundTx.hash, request_decision: requestTx.hash },
    next_step: "Submit the private payload to the registered FCC extension, then set FCC_WINNER_ADDRESS, FCC_DECISION_COMMITMENT and FCC_SIGNATURE and run npm run finalize:coston2"
  };
  const outPath = path.join(__dirname, "..", "artifacts", "coston2_purchase_pending.json");
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
