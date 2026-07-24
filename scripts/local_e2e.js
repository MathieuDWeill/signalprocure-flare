const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const XRP_USD_FEED_ID = "0x015852502f55534400000000000000000000000000";

async function main() {
  const [buyer, supplier, relayer, tee] = await ethers.getSigners();

  const Token = await ethers.getContractFactory("MockERC20");
  const token = await Token.deploy();
  await token.waitForDeployment();

  const Ftso = await ethers.getContractFactory("MockFtso");
  const ftso = await Ftso.deploy();
  await ftso.waitForDeployment();

  const Registry = await ethers.getContractFactory("MockFlareContractRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();
  await (await registry.setContractAddress("FtsoV2", await ftso.getAddress())).wait();

  const Escrow = await ethers.getContractFactory("SignalProcureEscrow");
  const escrow = await Escrow.deploy(tee.address, await registry.getAddress(), XRP_USD_FEED_ID);
  await escrow.waitForDeployment();

  const amount = 16_560_000n;
  await (await token.mint(buyer.address, amount)).wait();
  await (await token.connect(buyer).approve(await escrow.getAddress(), amount)).wait();

  const latest = await ethers.provider.getBlock("latest");
  const deadline = BigInt(latest.timestamp + 3600);
  const rfqCommitment = ethers.keccak256(ethers.toUtf8Bytes("RFQ-0042|demo-local"));
  const bidBundleCommitment = ethers.keccak256(ethers.toUtf8Bytes("private-bid-bundle|demo-local"));
  const decisionCommitment = ethers.keccak256(ethers.toUtf8Bytes("decision|helios|demo-local"));

  const createTx = await escrow.connect(buyer).createPurchase(await token.getAddress(), amount, deadline, rfqCommitment);
  const createRcpt = await createTx.wait();
  const fundTx = await escrow.connect(buyer).fund(0);
  const fundRcpt = await fundTx.wait();
  const requestTx = await escrow.connect(buyer).requestDecision(0, bidBundleCommitment);
  const requestRcpt = await requestTx.wait();

  const resultData = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256","address","address","address","uint256","address","bytes32","bytes32","bytes32","uint64"],
    [0, await escrow.getAddress(), buyer.address, await token.getAddress(), amount, supplier.address, decisionCommitment, rfqCommitment, bidBundleCommitment, deadline]
  );
  const actionId = ethers.keccak256(ethers.toUtf8Bytes("SignalProcure|local-action|0"));
  const submissionTag = "submit";
  const status = 1;
  const resultHash = ethers.keccak256(ethers.solidityPacked(
    ["bytes32","bytes32","bytes32","uint8"],
    [ethers.keccak256(resultData), actionId, ethers.keccak256(ethers.toUtf8Bytes(submissionTag)), status]
  ));
  const prefix = ethers.encodeBytes32String("TEE_ACTION_RESULT");
  const chainId = (await ethers.provider.getNetwork()).chainId;
  const payloadHash = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ["bytes32","uint256","bytes32"], [prefix, chainId, resultHash]
  ));
  const signature = await tee.signMessage(ethers.getBytes(payloadHash));
  const relayTx = await escrow.connect(relayer).relayFccDecision(resultData, actionId, submissionTag, status, signature);
  const relayRcpt = await relayTx.wait();
  const settleTx = await escrow.connect(relayer).settle(0);
  const settleRcpt = await settleTx.wait();

  const [xrpUsd] = await escrow.xrpUsdPriceWei.staticCall();
  const supplierBalance = await token.balanceOf(supplier.address);
  if (supplierBalance !== amount) throw new Error("settlement invariant failed");

  const out = {
    generated_at: new Date().toISOString(),
    mode: "LOCAL_HARDHAT_CRYPTOGRAPHIC_E2E",
    integrity_note: "This proves the contract/signature/state-machine integration locally. It is NOT Coston2 and NOT FCC evidence.",
    chain_id: (await ethers.provider.getNetwork()).chainId.toString(),
    escrow: await escrow.getAddress(),
    token: await token.getAddress(),
    registry: await registry.getAddress(),
    ftso: await ftso.getAddress(),
    buyer: buyer.address,
    supplier: supplier.address,
    tee_signer: tee.address,
    amount: amount.toString(),
    xrp_usd_mock_wei: xrpUsd.toString(),
    commitments: { rfq: rfqCommitment, bids: bidBundleCommitment, decision: decisionCommitment },
    fcc_action_result_compatibility: { action_id: actionId, submission_tag: submissionTag, status, result_hash: resultHash, payload_hash: payloadHash },
    txs: {
      create: createRcpt.hash,
      fund: fundRcpt.hash,
      request_decision: requestRcpt.hash,
      relay_decision: relayRcpt.hash,
      settle: settleRcpt.hash
    },
    final_supplier_balance: supplierBalance.toString()
  };

  const artifactsDir = path.join(__dirname, "..", "artifacts");
  fs.mkdirSync(artifactsDir, { recursive: true });
  fs.writeFileSync(path.join(artifactsDir, "local_e2e.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
