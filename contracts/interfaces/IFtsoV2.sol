// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IFtsoV2 {
    function getFeedByIdInWei(bytes21 feedId) external payable returns (uint256 value, uint64 timestamp);
}
