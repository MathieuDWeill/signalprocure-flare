const { ethers } = require("ethers");
require("dotenv").config();

function normalizeHex32(value) {
  if (!value) return null;
  const hex = String(value).startsWith("0x") ? String(value).slice(2) : String(value);
  return hex.padStart(64, "0");
}

function machineSignerAddress(machineData) {
  if (machineData.teeId && ethers.isAddress(machineData.teeId)) return ethers.getAddress(machineData.teeId);
  if (machineData.teeID && ethers.isAddress(machineData.teeID)) return ethers.getAddress(machineData.teeID);
  if (machineData.address && ethers.isAddress(machineData.address)) return ethers.getAddress(machineData.address);
  const pk = machineData.publicKey || machineData.PublicKey;
  if (typeof pk === "string" && pk.startsWith("0x")) return ethers.computeAddress(pk);
  if (pk && (pk.x || pk.X) && (pk.y || pk.Y)) {
    return ethers.computeAddress(`0x04${normalizeHex32(pk.x || pk.X)}${normalizeHex32(pk.y || pk.Y)}`);
  }
  throw new Error("Cannot derive TEE signer address from /info machineData");
}

async function main() {
  const url = process.env.EXT_PROXY_URL || process.argv[2];
  if (!url) {
    console.log("MANUAL ACTION REQUIRED: provide EXT_PROXY_URL for the official FCC extension proxy.");
    process.exitCode = 2;
    return;
  }
  const res = await fetch(`${url.replace(/\/$/, "")}/info`);
  if (!res.ok) throw new Error(`FCC proxy /info returned ${res.status}`);
  const info = await res.json();
  const machineData = info.machineData || {};
  const signer = machineSignerAddress(machineData);
  const out = {
    extProxyUrl: url,
    fccMode: process.env.SIMULATED_TEE === "true" ? "simulated-tee-on-real-coston2" : "official-fcc-tee",
    signer,
    machineData,
    attestationMode: info.attestation === "magic_pass" ? "simulated" : "attested-or-nonlocal",
  };
  console.log(JSON.stringify(out, null, 2));
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}

module.exports = { machineSignerAddress };
