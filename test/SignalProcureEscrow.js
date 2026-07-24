const { expect } = require("chai");
const { ethers } = require("hardhat");

async function deployFixture() {
  const [buyer, supplier, outsider, tee] = await ethers.getSigners();
  const Token = await ethers.getContractFactory("MockERC20");
  const token = await Token.deploy();
  const Ftso = await ethers.getContractFactory("MockFtso");
  const ftso = await Ftso.deploy();
  const Registry = await ethers.getContractFactory("MockFlareContractRegistry");
  const registry = await Registry.deploy();
  await registry.setContractAddress("FtsoV2", await ftso.getAddress());
  const Escrow = await ethers.getContractFactory("SignalProcureEscrow");
  const feed = "0x015852502f55534400000000000000000000000000";
  const escrow = await Escrow.deploy(tee.address, await registry.getAddress(), feed);
  return { buyer, supplier, outsider, tee, token, ftso, registry, escrow };
}

async function createFundRequest(ctx, deadlineDelta = 3600) {
  const { buyer, token, escrow } = ctx;
  const amount = 5_000_000n;
  await token.mint(buyer.address, amount);
  await token.connect(buyer).approve(await escrow.getAddress(), amount);
  const rfqCommitment = ethers.keccak256(ethers.toUtf8Bytes("RFQ-0042"));
  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const deadline = BigInt(now + deadlineDelta);
  await escrow.connect(buyer).createPurchase(await token.getAddress(), amount, deadline, rfqCommitment);
  await escrow.connect(buyer).fund(0);
  const bidCommitment = ethers.keccak256(ethers.toUtf8Bytes("encrypted-bids"));
  await escrow.connect(buyer).requestDecision(0, bidCommitment);
  return { amount, rfqCommitment, deadline, bidCommitment };
}

async function buildFccResult(ctx, overrides = {}) {
  const p = await ctx.escrow.purchases(0);
  const decision = overrides.decision || ethers.keccak256(ethers.toUtf8Bytes("supplier-score-proof"));
  const supplier = overrides.supplier || ctx.supplier.address;
  const amount = overrides.amount ?? p.amount;
  const id = overrides.id ?? 0;
  const contractAddr = overrides.contractAddr || await ctx.escrow.getAddress();
  const buyer = overrides.buyer || p.buyer;
  const token = overrides.token || p.token;
  const rfqCommitment = overrides.rfqCommitment || p.rfqCommitment;
  const bidBundleCommitment = overrides.bidBundleCommitment || p.bidBundleCommitment;
  const decisionDeadline = overrides.decisionDeadline || p.decisionDeadline;
  const resultData = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256","address","address","address","uint256","address","bytes32","bytes32","bytes32","uint64"],
    [id, contractAddr, buyer, token, amount, supplier, decision, rfqCommitment, bidBundleCommitment, decisionDeadline]
  );
  const actionId = ethers.keccak256(ethers.toUtf8Bytes(overrides.actionSeed || "fcc-action-0042"));
  const tag = overrides.tag || "submit";
  const status = overrides.status ?? 1;
  const resultHash = ethers.keccak256(ethers.solidityPacked(
    ["bytes32","bytes32","bytes32","uint8"],
    [ethers.keccak256(resultData), actionId, ethers.keccak256(ethers.toUtf8Bytes(tag)), status]
  ));
  const payloadHash = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ["bytes32","uint256","bytes32"],
    [ethers.encodeBytes32String("TEE_ACTION_RESULT"), overrides.chainId || (await ethers.provider.getNetwork()).chainId, resultHash]
  ));
  const sig = await ctx.tee.signMessage(ethers.getBytes(payloadHash));
  return { resultData, actionId, tag, status, sig, decision, supplier };
}

describe("SignalProcureEscrow", function () {
  it("deploys with the TEE signer unset and rejects relays until initialized", async function () {
    const [buyer, supplier, outsider, tee] = await ethers.getSigners();
    const Token = await ethers.getContractFactory("MockERC20");
    const token = await Token.deploy();
    const Ftso = await ethers.getContractFactory("MockFtso");
    const ftso = await Ftso.deploy();
    const Registry = await ethers.getContractFactory("MockFlareContractRegistry");
    const registry = await Registry.deploy();
    await registry.setContractAddress("FtsoV2", await ftso.getAddress());
    const Escrow = await ethers.getContractFactory("SignalProcureEscrow");
    const escrow = await Escrow.deploy(ethers.ZeroAddress, await registry.getAddress(), "0x015852502f55534400000000000000000000000000");
    const ctx = { buyer, supplier, outsider, tee, token, ftso, registry, escrow };
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx);
    await expect(escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(escrow, "TeeSignerUnset");
  });

  it("allows owner to initialize signer once from FCC registration evidence", async function () {
    const [owner, signer, nextSigner, outsider] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("MockFlareContractRegistry");
    const registry = await Registry.deploy();
    const Escrow = await ethers.getContractFactory("SignalProcureEscrow");
    const escrow = await Escrow.deploy(ethers.ZeroAddress, await registry.getAddress(), "0x015852502f55534400000000000000000000000000");
    await expect(escrow.initializeTeeSigner(signer.address, "fcc-extension:0x1234"))
      .to.emit(escrow, "TeeSignerInitialized")
      .withArgs(signer.address, "fcc-extension:0x1234");
    expect(await escrow.teeSigner()).to.equal(signer.address);
    await expect(escrow.initializeTeeSigner(nextSigner.address, "second-init"))
      .to.be.revertedWithCustomError(escrow, "InvalidState");
    await expect(escrow.connect(outsider).rotateTeeSigner(nextSigner.address, "not-owner"))
      .to.be.revertedWithCustomError(escrow, "Unauthorized");
    await expect(escrow.connect(owner).rotateTeeSigner(nextSigner.address, "fcc-rotation:0x5678"))
      .to.emit(escrow, "TeeSignerUpdated")
      .withArgs(signer.address, nextSigner.address, "fcc-rotation:0x5678");
  });

  it("rejects unauthorized signer initialization", async function () {
    const [, signer, outsider] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("MockFlareContractRegistry");
    const registry = await Registry.deploy();
    const Escrow = await ethers.getContractFactory("SignalProcureEscrow");
    const escrow = await Escrow.deploy(ethers.ZeroAddress, await registry.getAddress(), "0x015852502f55534400000000000000000000000000");
    await expect(escrow.connect(outsider).initializeTeeSigner(signer.address, "bad"))
      .to.be.revertedWithCustomError(escrow, "Unauthorized");
  });

  it("accepts FCC ActionResult, awards, and settles", async function () {
    const ctx = await deployFixture();
    const { amount } = await createFundRequest(ctx);
    const r = await buildFccResult(ctx);
    await expect(ctx.escrow.connect(ctx.outsider).relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.emit(ctx.escrow, "DecisionRelayed");
    await expect(ctx.escrow.connect(ctx.outsider).settle(0)).to.emit(ctx.escrow, "PurchaseSettled");
    expect(await ctx.token.balanceOf(ctx.supplier.address)).to.equal(amount);
  });

  it("rejects a validly signed FCC payload that substitutes the amount", async function () {
    const ctx = await deployFixture();
    const { amount } = await createFundRequest(ctx);
    const r = await buildFccResult(ctx, { amount: amount + 1n });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSignature");
  });

  it("rejects replay of an already accepted FCC result", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx);
    await ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig);
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidState");
  });

  it("rejects a result signed for a different chain id", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx, { chainId: 114n });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSignature");
  });

  it("rejects a validly signed FCC payload for another contract", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx, { contractAddr: ctx.outsider.address });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSignature");
  });

  it("rejects a validly signed FCC payload for another purchase id", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx, { id: 1 });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidState");
  });

  it("rejects a validly signed FCC payload that alters winner to zero", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx, { supplier: ethers.ZeroAddress });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSupplier");
  });

  it("rejects a validly signed FCC payload that alters commitments", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx, {
      bidBundleCommitment: ethers.keccak256(ethers.toUtf8Bytes("altered-bids")),
    });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSignature");
  });

  it("rejects malformed ActionResult.Data", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const malformed = "0x1234";
    const actionId = ethers.keccak256(ethers.toUtf8Bytes("malformed"));
    const tag = "submit";
    const status = 1;
    const resultHash = ethers.keccak256(ethers.solidityPacked(
      ["bytes32","bytes32","bytes32","uint8"],
      [ethers.keccak256(malformed), actionId, ethers.keccak256(ethers.toUtf8Bytes(tag)), status]
    ));
    const payloadHash = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
      ["bytes32","uint256","bytes32"],
      [ethers.encodeBytes32String("TEE_ACTION_RESULT"), (await ethers.provider.getNetwork()).chainId, resultHash]
    ));
    const sig = await ctx.tee.signMessage(ethers.getBytes(payloadHash));
    await expect(ctx.escrow.relayFccDecision(malformed, actionId, tag, status, sig)).to.be.reverted;
  });

  it("rejects a signature from an unregistered signer", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx);
    const badSig = await ctx.outsider.signMessage(ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes("wrong"))));
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, badSig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSignature");
  });

  it("rejects FCC failure/processing status", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx, { status: 0 });
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "InvalidSignature");
  });

  it("prevents buyer cancellation while confidential decision is pending", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    await expect(ctx.escrow.connect(ctx.buyer).cancel(0))
      .to.be.revertedWithCustomError(ctx.escrow, "DecisionStillPending");
  });

  it("rejects expired FCC decisions", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx, 60);
    const r = await buildFccResult(ctx);
    await ethers.provider.send("evm_increaseTime", [61]);
    await ethers.provider.send("evm_mine", []);
    await expect(ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig))
      .to.be.revertedWithCustomError(ctx.escrow, "DecisionExpired");
  });

  it("rejects unauthorized fund, request, and cancel callers", async function () {
    const ctx = await deployFixture();
    const amount = 5_000_000n;
    await ctx.token.mint(ctx.buyer.address, amount);
    await ctx.token.connect(ctx.buyer).approve(await ctx.escrow.getAddress(), amount);
    const deadline = BigInt((await ethers.provider.getBlock("latest")).timestamp + 3600);
    await ctx.escrow.connect(ctx.buyer).createPurchase(
      await ctx.token.getAddress(),
      amount,
      deadline,
      ethers.keccak256(ethers.toUtf8Bytes("RFQ-0042"))
    );
    await expect(ctx.escrow.connect(ctx.outsider).fund(0))
      .to.be.revertedWithCustomError(ctx.escrow, "Unauthorized");
    await ctx.escrow.connect(ctx.buyer).fund(0);
    await expect(ctx.escrow.connect(ctx.outsider).requestDecision(0, ethers.keccak256(ethers.toUtf8Bytes("bids"))))
      .to.be.revertedWithCustomError(ctx.escrow, "Unauthorized");
    await expect(ctx.escrow.connect(ctx.outsider).cancel(0))
      .to.be.revertedWithCustomError(ctx.escrow, "Unauthorized");
  });

  it("rejects double settlement", async function () {
    const ctx = await deployFixture();
    await createFundRequest(ctx);
    const r = await buildFccResult(ctx);
    await ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig);
    await ctx.escrow.settle(0);
    await expect(ctx.escrow.settle(0)).to.be.revertedWithCustomError(ctx.escrow, "InvalidState");
  });

  it("reverts funding and settlement on ERC20 failure", async function () {
    const ctx = await deployFixture();
    const amount = 5_000_000n;
    await ctx.token.mint(ctx.buyer.address, amount);
    await ctx.token.connect(ctx.buyer).approve(await ctx.escrow.getAddress(), amount);
    const deadline = BigInt((await ethers.provider.getBlock("latest")).timestamp + 3600);
    await ctx.escrow.connect(ctx.buyer).createPurchase(
      await ctx.token.getAddress(),
      amount,
      deadline,
      ethers.keccak256(ethers.toUtf8Bytes("RFQ-0042"))
    );
    await ctx.token.setFailTransfers(true);
    await expect(ctx.escrow.connect(ctx.buyer).fund(0))
      .to.be.revertedWithCustomError(ctx.escrow, "TransferFailed");

    await ctx.token.setFailTransfers(false);
    await ctx.escrow.connect(ctx.buyer).fund(0);
    await ctx.escrow.connect(ctx.buyer).requestDecision(0, ethers.keccak256(ethers.toUtf8Bytes("bids")));
    const r = await buildFccResult(ctx);
    await ctx.escrow.relayFccDecision(r.resultData, r.actionId, r.tag, r.status, r.sig);
    await ctx.token.setFailTransfers(true);
    await expect(ctx.escrow.settle(0)).to.be.revertedWithCustomError(ctx.escrow, "TransferFailed");
  });

  it("allows refund after decision deadline expires", async function () {
    const ctx = await deployFixture();
    const { amount } = await createFundRequest(ctx, 60);
    await ethers.provider.send("evm_increaseTime", [61]);
    await ethers.provider.send("evm_mine", []);
    await expect(ctx.escrow.connect(ctx.buyer).cancel(0)).to.emit(ctx.escrow, "PurchaseCancelled");
    expect(await ctx.token.balanceOf(ctx.buyer.address)).to.equal(amount);
  });

  it("reads XRP/USD through FlareContractRegistry", async function () {
    const ctx = await deployFixture();
    const [value] = await ctx.escrow.xrpUsdPriceWei.staticCall();
    expect(value).to.equal(550000000000000000n);
  });
});
