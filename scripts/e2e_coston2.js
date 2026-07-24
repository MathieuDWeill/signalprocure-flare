const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const { ethers } = require("ethers");
require("dotenv").config();

const ROOT = path.join(__dirname, "..");
const FCC = path.join(ROOT, ".fcc", "fce-sign");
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

function run(cmd, args, opts = {}) {
  execFileSync(cmd, args, { stdio: "inherit", ...opts });
}

function manual(message, nextCommand) {
  console.log("STATUS");
  console.log("BLOCKED");
  console.log("");
  console.log("WHAT I COMPLETED");
  console.log("- Prepared/validated all automated steps available before the human dependency.");
  console.log("");
  console.log("MANUAL ACTION REQUIRED");
  console.log(message);
  console.log("");
  console.log("EXACT NEXT COMMAND AFTER I DO IT");
  console.log(nextCommand);
  process.exitCode = 2;
}

function upsertEnv(file, key, value) {
  let body = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const line = `${key}=${value}`;
  if (new RegExp(`^${key}=`, "m").test(body)) body = body.replace(new RegExp(`^${key}=.*`, "m"), line);
  else body += `${body.endsWith("\n") || body.length === 0 ? "" : "\n"}${line}\n`;
  fs.writeFileSync(file, body);
}

async function walletStatus(pk) {
  const rpc = process.env.COSTON2_RPC_URL || process.env.CHAIN_URL || "https://coston2-api.flare.network/ext/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpc, 114);
  const wallet = new ethers.Wallet(pk, provider);
  const network = await provider.getNetwork();
  if (network.chainId !== 114n) throw new Error(`Expected Coston2 chainId 114, got ${network.chainId}`);
  const token = new ethers.Contract(FTESTXRP, ERC20, provider);
  const [nativeBalance, tokenBalance, symbol, decimals] = await Promise.all([
    provider.getBalance(wallet.address),
    token.balanceOf(wallet.address),
    token.symbol(),
    token.decimals(),
  ]);
  return { provider, wallet, network, nativeBalance, tokenBalance, symbol, decimals };
}

async function main() {
  run("node", ["scripts/fcc_prepare_official.js"], { cwd: ROOT });

  const pk = normalizePrivateKey(process.env.DEPLOYER_PRIVATE_KEY || process.env.DEPLOYMENT_PRIVATE_KEY || "");
  if (!pk) {
    manual("provide DEPLOYER_PRIVATE_KEY.", "npm run e2e:coston2");
    return;
  }
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) throw new Error("DEPLOYER_PRIVATE_KEY must be a 32-byte hex private key");

  const status = await walletStatus(pk);
  const required = BigInt(process.env.DEMO_FTESTXRP_AMOUNT || "100000");
  if (status.nativeBalance === 0n || status.tokenBalance < required) {
    console.log("WALLET TO FUND:");
    console.log(status.wallet.address);
    console.log("");
    console.log("REQUIRED:");
    console.log("- C2FLR for gas");
    console.log(`- enough FTestXRP/FXRP test asset for one procurement settlement (${required.toString()} raw ${status.symbol})`);
    manual("fund the wallet above from the Coston2 faucet.", "npm run e2e:coston2");
    return;
  }

  const envFile = path.join(FCC, ".env.local.coston2");
  const no0x = pk.slice(2);
  upsertEnv(envFile, "DEPLOYMENT_PRIVATE_KEY", no0x);
  upsertEnv(envFile, "INITIAL_OWNER", `"${status.wallet.address}"`);
  upsertEnv(envFile, "EXT_PROXY_URL", process.env.EXT_PROXY_URL || "");
  upsertEnv(envFile, "LANGUAGE", "python");
  upsertEnv(envFile, "SIMULATED_TEE", "true");
  upsertEnv(envFile, "LOCAL_MODE", "false");

  run("bash", ["./scripts/use-chain.sh", "local", "coston2", "python"], { cwd: FCC });
  run("bash", ["./scripts/pre-build.sh"], { cwd: FCC });

  const extensionEnv = path.join(FCC, "config", "extension.env");
  if (fs.existsSync(extensionEnv)) {
    const body = fs.readFileSync(extensionEnv, "utf8");
    const extensionId = (body.match(/^EXTENSION_ID=(.+)$/m) || [])[1] || null;
    const instructionSender = (body.match(/^INSTRUCTION_SENDER=(.+)$/m) || [])[1] || null;
    fs.mkdirSync(path.join(ROOT, "artifacts"), { recursive: true });
    fs.writeFileSync(path.join(ROOT, "artifacts", "fcc_extension_pending.json"), JSON.stringify({
      generated_at: new Date().toISOString(),
      mode: "OFFICIAL_FCC_EXTENSION_REGISTERED_AWAITING_TEE",
      chain_id: "114",
      scaffold: ".fcc/fce-sign",
      extension_id: extensionId,
      instruction_sender: instructionSender,
      simulated_tee: true,
      local_mode: false,
      next_step: "Start HTTPS tunnel to local port 6674, set EXT_PROXY_URL, then rerun npm run e2e:coston2."
    }, null, 2));
  }

  const extProxyUrl = process.env.EXT_PROXY_URL || "";
  if (!extProxyUrl || extProxyUrl.includes("<your_ngrok_url>")) {
    manual("start an HTTPS tunnel to local port 6674 and set EXT_PROXY_URL to its public URL.", "EXT_PROXY_URL=https://<your-tunnel> npm run e2e:coston2");
    return;
  }
  upsertEnv(envFile, "EXT_PROXY_URL", extProxyUrl);
  run("bash", ["./scripts/use-chain.sh", "local", "coston2", "python"], { cwd: FCC });

  const proxyToml = path.join(FCC, "config", "proxy", "extension_proxy.coston2.docker.toml");
  if (!fs.existsSync(proxyToml)) {
    manual("create .fcc/fce-sign/config/proxy/extension_proxy.coston2.docker.toml with the official Coston2 indexer DB credentials required by the FCC proxy.", "npm run e2e:coston2");
    return;
  }
  const proxyBody = fs.readFileSync(proxyToml, "utf8");
  if (proxyBody.includes("<your-indexer") || proxyBody.includes("password = \"\"")) {
    manual("fill the Coston2 indexer DB credentials in .fcc/fce-sign/config/proxy/extension_proxy.coston2.docker.toml.", "npm run e2e:coston2");
    return;
  }

  run("bash", ["./scripts/start-services.sh"], { cwd: FCC });
  run("bash", ["./scripts/post-build.sh"], { cwd: FCC });

  const identity = spawnSync("node", [path.join(ROOT, "scripts", "fcc_identity.js"), extProxyUrl], {
    cwd: ROOT,
    env: { ...process.env, EXT_PROXY_URL: extProxyUrl, SIMULATED_TEE: "true" },
    encoding: "utf8",
  });
  if (identity.status !== 0) throw new Error(identity.stderr || identity.stdout);
  const fccIdentity = JSON.parse(identity.stdout);

  process.env.FCC_TEE_SIGNER_ADDRESS = fccIdentity.signer;
  process.env.FCC_TEE_SIGNER_EVIDENCE = `fcc-proxy:${extProxyUrl}`;
  run("npx", ["hardhat", "run", "scripts/deploy.js", "--network", "coston2"], {
    cwd: ROOT,
    env: { ...process.env, FCC_TEE_SIGNER_ADDRESS: fccIdentity.signer, FCC_TEE_SIGNER_EVIDENCE: `fcc-proxy:${extProxyUrl}` },
  });

  manual(
    "the FCC procurement instruction submit/poll/relay adapter still needs the exact ActionResult response shape from the running official proxy before broadcasting relay/settle.",
    "npm run finalize:coston2"
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
