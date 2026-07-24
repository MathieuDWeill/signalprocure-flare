const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY = "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019";
const FTESTXRP = "0x0b6A3645c240605887a5532109323A3E12273dc7";
const registryAbi = ["function getContractAddressByName(string) view returns (address)"];
const erc20Abi = ["function symbol() view returns (string)", "function decimals() view returns (uint8)"];

async function main() {
  const rpc = process.env.COSTON2_RPC_URL || "https://coston2-api.flare.network/ext/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpc, 114);
  const net = await provider.getNetwork();
  if (net.chainId !== 114n) throw new Error(`Expected Coston2 chain 114, got ${net.chainId}`);
  const registry = new ethers.Contract(REGISTRY, registryAbi, provider);
  const ftso = await registry.getContractAddressByName("FtsoV2");
  const token = new ethers.Contract(FTESTXRP, erc20Abi, provider);
  const [symbol, decimals] = await Promise.all([token.symbol(), token.decimals()]);
  console.log(JSON.stringify({
    ok: true,
    chain_id: net.chainId.toString(),
    latest_block: await provider.getBlockNumber(),
    flare_contract_registry: REGISTRY,
    ftso_v2: ftso,
    ftestxrp: FTESTXRP,
    token_symbol: symbol,
    token_decimals: Number(decimals),
  }, null, 2));
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
