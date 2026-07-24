const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const FLARE_CONTRACT_REGISTRY = "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019";
const COSTON2_FTESTXRP = "0x0b6A3645c240605887a5532109323A3E12273dc7";
const XRP_USD_FEED_ID = "0x015852502f55534400000000000000000000000000";
const EXPLORER_TX = "https://coston2-explorer.flare.network/tx/";
const EXPLORER_ADDRESS = "https://coston2-explorer.flare.network/address/";

async function receiptEvidence(provider, tx) {
  if (!tx) return null;
  const receipt = await tx.wait();
  const block = await provider.getBlock(receipt.blockNumber);
  return {
    hash: tx.hash,
    block_number: Number(receipt.blockNumber),
    timestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
    explorer_url: EXPLORER_TX + tx.hash,
  };
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const chain = await ethers.provider.getNetwork();
  if (network.name === "coston2" && chain.chainId !== 114n) throw new Error(`Wrong chain: ${chain.chainId}`);

  const Registry = new ethers.Contract(
    FLARE_CONTRACT_REGISTRY,
    ["function getContractAddressByName(string) view returns (address)"],
    deployer
  );
  const ftsoV2 = await Registry.getContractAddressByName("FtsoV2");
  if (ftsoV2 === ethers.ZeroAddress) throw new Error("FtsoV2 not resolved from FlareContractRegistry");

  const Factory = await ethers.getContractFactory("SignalProcureEscrow");
  const c = await Factory.deploy(ethers.ZeroAddress, FLARE_CONTRACT_REGISTRY, XRP_USD_FEED_ID);
  await c.waitForDeployment();
  const contractAddress = await c.getAddress();
  const deploymentTx = c.deploymentTransaction();
  const deploymentEvidence = await receiptEvidence(ethers.provider, deploymentTx);

  let teeSigner = null;
  let teeSignerInitialization = null;
  const configuredSigner = process.env.FCC_TEE_SIGNER_ADDRESS || process.env.TEE_SIGNER_ADDRESS || "";
  if (configuredSigner) {
    if (!ethers.isAddress(configuredSigner)) throw new Error("FCC_TEE_SIGNER_ADDRESS/TEE_SIGNER_ADDRESS is not a valid address");
    const tx = await c.initializeTeeSigner(configuredSigner, process.env.FCC_TEE_SIGNER_EVIDENCE || "provided-by-fcc-registration");
    teeSignerInitialization = await receiptEvidence(ethers.provider, tx);
    teeSigner = configuredSigner;
  }

  const out = {
    generated_at: new Date().toISOString(),
    network: network.name,
    chain_id: chain.chainId.toString(),
    deployer: deployer.address,
    signalprocure_escrow: contractAddress,
    signalprocure_escrow_explorer: EXPLORER_ADDRESS + contractAddress,
    deployment_tx: deploymentEvidence?.hash || deploymentTx?.hash || null,
    deployment: deploymentEvidence,
    flare_contract_registry: FLARE_CONTRACT_REGISTRY,
    ftso_v2_resolved: ftsoV2,
    xrp_usd_feed_id: XRP_USD_FEED_ID,
    settlement_token_coston2_ftestxrp: COSTON2_FTESTXRP,
    tee_signer: teeSigner,
    tee_signer_initialization_tx: teeSignerInitialization?.hash || null,
    tee_signer_initialization: teeSignerInitialization,
    tee_signer_note: teeSigner
      ? "Initialized from FCC_TEE_SIGNER_ADDRESS/TEE_SIGNER_ADDRESS supplied by FCC registration workflow."
      : "Unset at deployment. Initialize only after obtaining the registered FCC TEE machine/signer identity.",
  };
  fs.mkdirSync(path.join(__dirname, "..", "artifacts"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "artifacts", "deployment.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
