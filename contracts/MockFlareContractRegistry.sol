// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

contract MockFlareContractRegistry {
    mapping(bytes32 => address) public contractsByHash;

    function setContractAddress(string calldata name, address value) external {
        contractsByHash[keccak256(bytes(name))] = value;
    }

    function getContractAddressByName(string calldata name) external view returns (address) {
        return contractsByHash[keccak256(bytes(name))];
    }
}
