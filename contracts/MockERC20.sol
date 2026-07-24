// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
contract MockERC20 {
    string public name = "Mock FXRP";
    string public symbol = "mFXRP";
    uint8 public decimals = 6;
    bool public failTransfers;
    mapping(address=>uint256) public balanceOf;
    mapping(address=>mapping(address=>uint256)) public allowance;
    function setFailTransfers(bool value) external { failTransfers = value; }
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function approve(address spender, uint256 amount) external returns(bool){ allowance[msg.sender][spender]=amount; return true; }
    function transfer(address to,uint256 amount) external returns(bool){ if(failTransfers) return false; require(balanceOf[msg.sender]>=amount); balanceOf[msg.sender]-=amount; balanceOf[to]+=amount; return true; }
    function transferFrom(address from,address to,uint256 amount) external returns(bool){ if(failTransfers) return false; require(balanceOf[from]>=amount && allowance[from][msg.sender]>=amount); allowance[from][msg.sender]-=amount; balanceOf[from]-=amount; balanceOf[to]+=amount; return true; }
}
