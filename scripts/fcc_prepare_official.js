const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const WORK = path.join(ROOT, ".fcc", "fce-sign");
const REPO = "https://github.com/flare-foundation/fce-sign.git";

function run(cmd, args, opts = {}) {
  execFileSync(cmd, args, { stdio: "inherit", ...opts });
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copy(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function write(dest, body) {
  ensureDir(path.dirname(dest));
  fs.writeFileSync(dest, body);
}

function replaceInFile(file, replacements) {
  let body = fs.readFileSync(file, "utf8");
  for (const [from, to] of replacements) body = body.replace(from, to);
  fs.writeFileSync(file, body);
}

function main() {
  ensureDir(path.dirname(WORK));
  if (!fs.existsSync(WORK)) {
    run("git", ["clone", "--depth", "1", REPO, WORK]);
  } else {
    run("git", ["-C", WORK, "fetch", "--depth", "1", "origin", "main"]);
    run("git", ["-C", WORK, "reset", "--hard", "origin/main"]);
  }

  // fce-sign main currently builds the extension server from tee-node v0.0.20,
  // while tee-proxy v0.0.18 imports tee-node v0.0.21. Keeping them mismatched
  // makes the official proxy reject the TEE_INFO bootstrap signature.
  for (const dockerfile of ["Dockerfile", path.join("python", "Dockerfile"), path.join("typescript", "Dockerfile")]) {
    const file = path.join(WORK, dockerfile);
    if (fs.existsSync(file)) {
      replaceInFile(file, [
        [/ARG TEE_NODE_VERSION=v0\.0\.20/g, "ARG TEE_NODE_VERSION=v0.0.21"],
        [/tee-node v0\.0\.20/g, "tee-node v0.0.21"],
      ]);
    }
  }

  ensureDir(path.join(WORK, "python", "signalprocure"));
  copy(path.join(ROOT, "app", "core.py"), path.join(WORK, "python", "signalprocure", "core.py"));
  copy(path.join(ROOT, "fcc_extension", "handler_core.py"), path.join(WORK, "python", "signalprocure", "handler_core.py"));
  copy(path.join(ROOT, "fcc_extension", "official_handlers.py"), path.join(WORK, "python", "signalprocure", "official_handlers.py"));
  write(path.join(WORK, "python", "signalprocure", "__init__.py"), "");
  replaceInFile(path.join(WORK, "python", "signalprocure", "handler_core.py"), [
    ["from app.core import Bid, Policy, canonical_json, commitment, score_bids", "from signalprocure.core import Bid, Policy, canonical_json, commitment, score_bids"],
  ]);
  replaceInFile(path.join(WORK, "python", "signalprocure", "official_handlers.py"), [
    ["from fcc_extension.handler_core import evaluate_private_payload", "from signalprocure.handler_core import evaluate_private_payload"],
  ]);

  write(path.join(WORK, "python", "app", "config.py"), `"""SignalProcure procurement extension constants."""

VERSION = "0.1.0-signalprocure"
OP_TYPE_PROCUREMENT = "PROCUREMENT"
OP_COMMAND_EVALUATE = "EVALUATE_BIDS"
`);

  write(path.join(WORK, "python", "app", "handlers.py"), `"""Official FCC Python scaffold adapter for SignalProcure."""

from __future__ import annotations

from typing import Any

from base.types import Framework
from app.config import VERSION, OP_TYPE_PROCUREMENT, OP_COMMAND_EVALUATE
from signalprocure.official_handlers import handle_procurement_evaluate


def set_sign_port(port: str) -> None:
    # SignalProcure receives already-decoded originalMessage bytes from the
    # official framework. It does not call the node decrypt endpoint itself.
    _ = port


def register(framework: Framework) -> None:
    framework.handle(OP_TYPE_PROCUREMENT, OP_COMMAND_EVALUATE, handle_procurement_evaluate)


def report_state() -> Any:
    return {"version": VERSION, "handler": "signalprocure-private-procurement"}
`);

  write(path.join(WORK, "contracts", "InstructionSender.sol"), `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import { ITeeExtensionRegistry } from "./interfaces/ITeeExtensionRegistry.sol";
import { ITeeMachineRegistry } from "./interfaces/ITeeMachineRegistry.sol";

/// @title SignalProcureInstructionSender
/// @notice Official FCC instruction gateway for private procurement evaluation.
contract InstructionSender {
    bytes32 public constant OP_TYPE_PROCUREMENT = bytes32("PROCUREMENT");
    bytes32 public constant OP_COMMAND_EVALUATE = bytes32("EVALUATE_BIDS");

    ITeeExtensionRegistry public immutable TEE_EXTENSION_REGISTRY;
    ITeeMachineRegistry public immutable TEE_MACHINE_REGISTRY;
    uint256 private constant FIRST_PUBLIC_EXTENSION_ID = 0x10000;
    uint256 private _extensionId;

    constructor(
        ITeeExtensionRegistry _teeExtensionRegistry,
        ITeeMachineRegistry _teeMachineRegistry
    ) {
        require(address(_teeExtensionRegistry) != address(0), "TeeExtensionRegistry cannot be zero address");
        require(address(_teeMachineRegistry) != address(0), "TeeMachineRegistry cannot be zero address");
        require(address(_teeExtensionRegistry).code.length > 0, "TeeExtensionRegistry has no code");
        require(address(_teeMachineRegistry).code.length > 0, "TeeMachineRegistry has no code");
        TEE_EXTENSION_REGISTRY = _teeExtensionRegistry;
        TEE_MACHINE_REGISTRY = _teeMachineRegistry;
    }

    function setExtensionId() external {
        require(_extensionId == 0, "Extension ID already set.");
        uint256 c = TEE_EXTENSION_REGISTRY.nextPublicExtensionId();
        for (uint256 i = FIRST_PUBLIC_EXTENSION_ID; i < c; ++i) {
            if (TEE_EXTENSION_REGISTRY.getTeeExtensionInstructionsSender(i) == address(this)) {
                _extensionId = i;
                return;
            }
        }
        revert("Extension ID not found.");
    }

    function extensionId() external view returns (uint256) {
        return _getExtensionId();
    }

    function previewTeeId() external view returns (address) {
        address[] memory teeIds = TEE_MACHINE_REGISTRY.getRandomTeeIds(_getExtensionId(), 1);
        require(teeIds.length == 1, "TEE not available");
        return teeIds[0];
    }

    function evaluateBids(bytes calldata privatePayload) external payable returns (bytes32 instructionId) {
        instructionId = _sendEvaluation(privatePayload);
    }

    function updateKey(bytes calldata privatePayload) external payable returns (bytes32 instructionId) {
        instructionId = _sendEvaluation(privatePayload);
    }

    function sign(bytes calldata privatePayload) external payable returns (bytes32 instructionId) {
        instructionId = _sendEvaluation(privatePayload);
    }

    function _sendEvaluation(bytes calldata privatePayload) internal returns (bytes32 instructionId) {
        address[] memory teeIds = TEE_MACHINE_REGISTRY.getRandomTeeIds(_getExtensionId(), 1);
        address[] memory cosigners = new address[](0);
        ITeeExtensionRegistry.TeeInstructionParams memory params = ITeeExtensionRegistry.TeeInstructionParams({
            opType: OP_TYPE_PROCUREMENT,
            opCommand: OP_COMMAND_EVALUATE,
            message: privatePayload,
            cosigners: cosigners,
            cosignersThreshold: 0,
            claimBackAddress: msg.sender
        });
        instructionId = TEE_EXTENSION_REGISTRY.sendInstructions{value: msg.value}(teeIds, params);
    }

    function _getExtensionId() internal view returns (uint256) {
        require(_extensionId != 0, "Extension ID is not set.");
        return _extensionId;
    }
}
`);

  const reqPath = path.join(WORK, "python", "requirements.txt");
  const req = fs.readFileSync(reqPath, "utf8");
  if (!req.includes("eth-abi")) fs.appendFileSync(reqPath, "\neth-abi>=5.0\n");

  console.log(JSON.stringify({
    ok: true,
    scaffold: WORK,
    modeCommand: "./scripts/use-chain.sh local coston2 python",
    note: "Official fce-sign scaffold prepared with SignalProcure app handler only; base/proxy framework kept intact.",
  }, null, 2));
}

main();
