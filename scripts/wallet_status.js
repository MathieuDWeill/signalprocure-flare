const { ethers } = require("ethers");
require("dotenv").config();

const FTESTXRP = process.env.FTESTXRP_ADDRESS || "0x0b6A3645c240605887a5532109323A3E12273dc7";
const ERC20 = [
  "function balanceOf(address) view returns (uint256)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
];

function normalizePrivateKey(value) {
  if (!value) return "";
  const trimmed = value.trim().replace(/^['"]|['"]$/g, "");
  return trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
}

async function main() {
  const pk = normalizePrivateKey(process.env.DEPLOYER_PRIVATE_KEY || process.env.DEPLOYMENT_PRIVATE_KEY || "");
  if (!pk) {
    console.log("MANUAL ACTION REQUIRED: provide DEPLOYER_PRIVATE_KEY.");
    process.exitCode = 2;
    return;
  }
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) {
    throw new Error("DEPLOYER_PRIVATE_KEY must be a 32-byte hex private key");
  }

  const rpc = process.env.COSTON2_RPC_URL || process.env.CHAIN_URL || "https://coston2-api.flare.network/ext/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpc, 114);
  const wallet = new ethers.Wallet(pk, provider);
  const network = await provider.getNetwork();
  if (network.chainId !== 114n) throw new Error(`Expected Coston2 chainId 114, got ${network.chainId}`);

  const token = new ethers.Contract(FTESTXRP, ERC20, provider);
  const [nativeBalance, tokenBalance, symbol, decimals, blockNumber] = await Promise.all([
    provider.getBalance(wallet.address),
    token.balanceOf(wallet.address),
    token.symbol(),
    token.decimals(),
    provider.getBlockNumber(),
  ]);

  const out = {
    network: "coston2",
    chainId: network.chainId.toString(),
    latestBlock: blockNumber,
    deployer: wallet.address,
    c2flrBalanceWei: nativeBalance.toString(),
    c2flrBalance: ethers.formatEther(nativeBalance),
    ftestxrp: FTESTXRP,
    ftestxrpSymbol: symbol,
    ftestxrpDecimals: Number(decimals),
    ftestxrpBalanceRaw: tokenBalance.toString(),
    ftestxrpBalance: ethers.formatUnits(tokenBalance, decimals),
  };
  console.log(JSON.stringify(out, null, 2));

  const required = BigInt(process.env.DEMO_FTESTXRP_AMOUNT || "100000");
  if (nativeBalance === 0n || tokenBalance < required) {
    console.log("");
    console.log("WALLET TO FUND:");
    console.log(wallet.address);
    console.log("");
    console.log("REQUIRED:");
    console.log("- C2FLR for gas");
    console.log(`- at least ${required.toString()} raw ${symbol} for one procurement settlement`);
    process.exitCode = 3;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
