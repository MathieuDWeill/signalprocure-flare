const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const FLARE_CONTRACT_REGISTRY = "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019";
const COSTON2_FTESTXRP = "0x0b6A3645c240605887a5532109323A3E12273dc7";
const XRP_USD_FEED_ID = "0x015852502f55534400000000000000000000000000";

async function main() {
  const teeSigner = process.env.TEE_SIGNER_ADDRESS;
  if (!teeSigner || !ethers.isAddress(teeSigner)) {
    throw new Error("Set TEE_SIGNER_ADDRESS to the signer used by the FCC extension/simulated TEE");
  }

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
  const c = await Factory.deploy(teeSigner, FLARE_CONTRACT_REGISTRY, XRP_USD_FEED_ID);
  await c.waitForDeployment();
  const contractAddress = await c.getAddress();
  const deploymentTx = c.deploymentTransaction();

  const out = {
    generated_at: new Date().toISOString(),
    network: network.name,
    chain_id: chain.chainId.toString(),
    deployer: deployer.address,
    signalprocure_escrow: contractAddress,
    deployment_tx: deploymentTx?.hash || null,
    flare_contract_registry: FLARE_CONTRACT_REGISTRY,
    ftso_v2_resolved: ftsoV2,
    xrp_usd_feed_id: XRP_USD_FEED_ID,
    settlement_token_coston2_ftestxrp: COSTON2_FTESTXRP,
    tee_signer: teeSigner,
  };
  fs.mkdirSync(path.join(__dirname, "..", "artifacts"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "artifacts", "deployment.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
