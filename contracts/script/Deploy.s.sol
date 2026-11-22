// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script} from "forge-std/Script.sol";
import "forge-std/console2.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";

/// @notice Deploy ClubRegistry. No constructor args; the address is then set as
/// REGISTRY_ADDRESS + DEPLOY_BLOCK in the app's .env.local.
/// Run: forge script script/Deploy.s.sol --rpc-url base --broadcast --verify
contract Deploy is Script {
    function run() external returns (ClubRegistry reg) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(deployerKey);
        reg = new ClubRegistry();
        vm.stopBroadcast();
        console2.log("ClubRegistry deployed at", address(reg));
        console2.log("Deploy block", block.number);
    }
}
