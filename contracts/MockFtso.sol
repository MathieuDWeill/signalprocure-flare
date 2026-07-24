// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
contract MockFtso {
    uint256 public value = 550000000000000000;
    function setValue(uint256 v) external { value = v; }
    function getFeedByIdInWei(bytes21) external payable returns(uint256,uint64){ return (value,uint64(block.timestamp)); }
}
