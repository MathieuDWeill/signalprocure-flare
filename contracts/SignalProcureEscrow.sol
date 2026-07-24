// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20Minimal} from "./interfaces/IERC20Minimal.sol";
import {IFtsoV2} from "./interfaces/IFtsoV2.sol";
import {IFlareContractRegistry} from "./interfaces/IFlareContractRegistry.sol";

/// @title SignalProcureEscrow
/// @notice Private-procurement escrow: commitments in, TEE-signed award, interoperable token settlement out.
/// @dev Hackathon prototype. The FCC extension may call relayDecision directly or through a relayer.
contract SignalProcureEscrow {
    enum State { Created, Funded, DecisionRequested, Awarded, Settled, Cancelled }

    struct Purchase {
        address buyer;
        address token;
        uint256 amount;
        uint64 decisionDeadline;
        bytes32 rfqCommitment;
        bytes32 bidBundleCommitment;
        address winningSupplier;
        bytes32 decisionCommitment;
        State state;
    }

    bytes32 private constant TEE_ACTION_RESULT_PREFIX = bytes32("TEE_ACTION_RESULT");

    uint256 private constant SECP256K1N_DIV_2 =
        0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0;

    address public immutable owner;
    IFlareContractRegistry public immutable flareContractRegistry;
    bytes21 public immutable xrpUsdFeedId;
    address public teeSigner;
    uint256 public nextPurchaseId;
    uint256 private _entered;
    mapping(uint256 => Purchase) public purchases;

    event PurchaseCreated(uint256 indexed id, address indexed buyer, address indexed token, uint256 amount, uint64 decisionDeadline, bytes32 rfqCommitment);
    event PurchaseFunded(uint256 indexed id, uint256 amount);
    event DecisionRequested(uint256 indexed id, bytes32 bidBundleCommitment);
    event DecisionRelayed(uint256 indexed id, address indexed supplier, bytes32 decisionCommitment);
    event PurchaseSettled(uint256 indexed id, address indexed supplier, uint256 amount);
    event PurchaseCancelled(uint256 indexed id, uint256 refundedAmount);
    event TeeSignerInitialized(address indexed signer, string evidence);
    event TeeSignerUpdated(address indexed previousSigner, address indexed signer, string evidence);

    error Unauthorized();
    error InvalidState();
    error InvalidAddress();
    error InvalidAmount();
    error InvalidDeadline();
    error DecisionExpired();
    error DecisionStillPending();
    error InvalidSupplier();
    error TeeSignerUnset();
    error InvalidSignature();
    error TransferFailed();
    error ReentrantCall();

    constructor(address _teeSigner, address _flareContractRegistry, bytes21 _xrpUsdFeedId) {
        if (_flareContractRegistry == address(0)) revert InvalidAddress();
        owner = msg.sender;
        teeSigner = _teeSigner;
        flareContractRegistry = IFlareContractRegistry(_flareContractRegistry);
        xrpUsdFeedId = _xrpUsdFeedId;
        if (_teeSigner != address(0)) emit TeeSignerInitialized(_teeSigner, "constructor");
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier nonReentrant() {
        if (_entered == 1) revert ReentrantCall();
        _entered = 1;
        _;
        _entered = 0;
    }

    function initializeTeeSigner(address signer, string calldata evidence) external onlyOwner {
        if (teeSigner != address(0)) revert InvalidState();
        if (signer == address(0)) revert InvalidAddress();
        teeSigner = signer;
        emit TeeSignerInitialized(signer, evidence);
    }

    function rotateTeeSigner(address signer, string calldata evidence) external onlyOwner {
        if (teeSigner == address(0)) revert TeeSignerUnset();
        if (signer == address(0)) revert InvalidAddress();
        address previousSigner = teeSigner;
        teeSigner = signer;
        emit TeeSignerUpdated(previousSigner, signer, evidence);
    }

    function createPurchase(
        address token,
        uint256 amount,
        uint64 decisionDeadline,
        bytes32 rfqCommitment
    ) external returns (uint256 id) {
        if (token == address(0)) revert InvalidAddress();
        if (amount == 0) revert InvalidAmount();
        if (decisionDeadline <= block.timestamp) revert InvalidDeadline();
        id = nextPurchaseId++;
        purchases[id] = Purchase({
            buyer: msg.sender,
            token: token,
            amount: amount,
            decisionDeadline: decisionDeadline,
            rfqCommitment: rfqCommitment,
            bidBundleCommitment: bytes32(0),
            winningSupplier: address(0),
            decisionCommitment: bytes32(0),
            state: State.Created
        });
        emit PurchaseCreated(id, msg.sender, token, amount, decisionDeadline, rfqCommitment);
    }

    function fund(uint256 id) external nonReentrant {
        Purchase storage p = purchases[id];
        if (msg.sender != p.buyer) revert Unauthorized();
        if (p.state != State.Created) revert InvalidState();
        p.state = State.Funded;
        _safeTransferFrom(p.token, msg.sender, address(this), p.amount);
        emit PurchaseFunded(id, p.amount);
    }

    function requestDecision(uint256 id, bytes32 bidBundleCommitment) external {
        Purchase storage p = purchases[id];
        if (msg.sender != p.buyer) revert Unauthorized();
        if (p.state != State.Funded) revert InvalidState();
        if (block.timestamp > p.decisionDeadline) revert DecisionExpired();
        if (bidBundleCommitment == bytes32(0)) revert InvalidSignature();
        p.bidBundleCommitment = bidBundleCommitment;
        p.state = State.DecisionRequested;
        emit DecisionRequested(id, bidBundleCommitment);
    }

    /// @notice Relay a result signed by the current Flare FCC ActionResult signing scheme.
    /// @dev resultData must ABI-decode as:
    ///      (purchaseId, contractAddr, buyer, token, amount, supplier, decisionCommitment,
    ///       rfqCommitment, bidBundleCommitment, decisionDeadline).
    ///      The TEE signature is over keccak256(abi.encode(TEE_ACTION_RESULT_PREFIX, chainId,
    ///      ActionResult.Hash())), then EIP-191 personal-sign wrapped, matching current FCC examples.
    function relayFccDecision(
        bytes calldata resultData,
        bytes32 actionId,
        string calldata submissionTag,
        uint8 status,
        bytes calldata signature
    ) external {
        if (teeSigner == address(0)) revert TeeSignerUnset();
        if (status != 1) revert InvalidSignature();
        bytes32 resultHash = keccak256(abi.encodePacked(
            keccak256(resultData),
            actionId,
            keccak256(bytes(submissionTag)),
            status
        ));
        bytes32 payloadHash = keccak256(abi.encode(TEE_ACTION_RESULT_PREFIX, block.chainid, resultHash));
        address signer = _recover(_toEthSignedMessageHash(payloadHash), signature);
        if (signer != teeSigner) revert InvalidSignature();

        (
            uint256 id,
            address contractAddr,
            address buyer,
            address token,
            uint256 amount,
            address supplier,
            bytes32 decisionCommitment,
            bytes32 rfqCommitment,
            bytes32 bidBundleCommitment,
            uint64 decisionDeadline
        ) = abi.decode(resultData, (uint256,address,address,address,uint256,address,bytes32,bytes32,bytes32,uint64));

        if (contractAddr != address(this)) revert InvalidSignature();
        Purchase storage p = purchases[id];
        if (p.state != State.DecisionRequested) revert InvalidState();
        if (block.timestamp > p.decisionDeadline) revert DecisionExpired();
        if (supplier == address(0)) revert InvalidSupplier();
        if (decisionCommitment == bytes32(0)) revert InvalidSignature();
        if (
            buyer != p.buyer || token != p.token || amount != p.amount ||
            rfqCommitment != p.rfqCommitment || bidBundleCommitment != p.bidBundleCommitment ||
            decisionDeadline != p.decisionDeadline
        ) revert InvalidSignature();

        p.winningSupplier = supplier;
        p.decisionCommitment = decisionCommitment;
        p.state = State.Awarded;
        emit DecisionRelayed(id, supplier, decisionCommitment);
    }

    function settle(uint256 id) external nonReentrant {
        Purchase storage p = purchases[id];
        if (p.state != State.Awarded) revert InvalidState();
        p.state = State.Settled;
        _safeTransfer(p.token, p.winningSupplier, p.amount);
        emit PurchaseSettled(id, p.winningSupplier, p.amount);
    }

    /// @notice Buyer can cancel before requesting a decision, or after the confidential decision window expires.
    function cancel(uint256 id) external nonReentrant {
        Purchase storage p = purchases[id];
        if (msg.sender != p.buyer) revert Unauthorized();
        if (p.state == State.Funded) {
            // allowed immediately
        } else if (p.state == State.DecisionRequested) {
            if (block.timestamp <= p.decisionDeadline) revert DecisionStillPending();
        } else {
            revert InvalidState();
        }
        p.state = State.Cancelled;
        _safeTransfer(p.token, p.buyer, p.amount);
        emit PurchaseCancelled(id, p.amount);
    }

    /// @notice Resolve FtsoV2 from FlareContractRegistry at call time so protocol upgrades do not stale the escrow.
    function xrpUsdPriceWei() external payable returns (uint256 value, uint64 timestamp) {
        address ftso = flareContractRegistry.getContractAddressByName("FtsoV2");
        if (ftso == address(0)) revert InvalidAddress();
        return IFtsoV2(ftso).getFeedByIdInWei{value: msg.value}(xrpUsdFeedId);
    }

    function _safeTransfer(address token, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = token.call(abi.encodeCall(IERC20Minimal.transfer, (to, amount)));
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = token.call(abi.encodeCall(IERC20Minimal.transferFrom, (from, to, amount)));
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }

    function _toEthSignedMessageHash(bytes32 digest) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest));
    }

    function _recover(bytes32 digest, bytes memory signature) internal pure returns (address) {
        if (signature.length != 65) revert InvalidSignature();
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }
        if (uint256(s) > SECP256K1N_DIV_2) revert InvalidSignature();
        if (v < 27) v += 27;
        if (v != 27 && v != 28) revert InvalidSignature();
        address recovered = ecrecover(digest, v, r, s);
        if (recovered == address(0)) revert InvalidSignature();
        return recovered;
    }
}
