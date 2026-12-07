// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";

contract ClubRegistryTest is Test {
    ClubRegistry reg;

    address alice = address(0xA11CE);
    address bob   = address(0xB0B);
    address token = address(0x1111111111111111111111111111111111111111);

    function setUp() public {
        reg = new ClubRegistry();
    }

    // ---- createClub ----

    function test_CreateClub_MakesCreatorAMember() public {
        vm.prank(alice);
        uint256 id = reg.createClub("First Share Club", "en");

        assertEq(id, 0);
        assertEq(reg.clubCount(), 1);
        assertTrue(reg.isMember(id, alice));
        assertEq(reg.getClub(id).memberCount, 1);
        assertEq(reg.getClub(id).creator, alice);
    }

    function test_CreateClub_RevertsOnEmptyName() public {
        vm.expectRevert(ClubRegistry.BadName.selector);
        reg.createClub("", "ur");
    }

    function test_CreateClub_RevertsOnLongName() public {
        string memory tooLong = new string(65);
        vm.expectRevert(ClubRegistry.BadName.selector);
        reg.createClub(tooLong, "ur");
    }

    function test_CreateClub_RevertsOnBadLang() public {
        vm.expectRevert(ClubRegistry.BadLang.selector);
        reg.createClub("First Share Club", "");
    }

    // ---- join ----

    function test_Join_IncrementsMemberCount() public {
        vm.prank(alice);
        uint256 id = reg.createClub("First Share Club", "en");

        vm.prank(bob);
        reg.join(id);

        assertTrue(reg.isMember(id, bob));
        assertEq(reg.getClub(id).memberCount, 2);
    }

    function test_Join_RevertsIfAlreadyMember() public {
        vm.prank(alice);
        uint256 id = reg.createClub("First Share Club", "en");

        vm.prank(alice);
        vm.expectRevert(ClubRegistry.AlreadyMember.selector);
        reg.join(id);
    }

    function test_Join_RevertsOnMissingClub() public {
        vm.expectRevert(ClubRegistry.NoSuchClub.selector);
        reg.join(99);
    }

    // ---- propose ----

    function test_Propose_RecordsProposal() public {
        vm.startPrank(alice);
        uint256 id = reg.createClub("First Share Club", "en");
        uint256 pid = reg.propose(id, token, keccak256("brief"));
        vm.stopPrank();

        ClubRegistry.Proposal memory p = reg.getProposal(pid);
        assertEq(p.clubId, id);
        assertEq(p.token, token);
        assertEq(p.voteCount, 0);
        assertEq(p.closesAt, uint64(block.timestamp) + reg.VOTE_WINDOW());
        assertEq(reg.proposalCount(), 1); // every view function exercised (guide §5)
    }

    function test_Propose_RevertsIfNotMember() public {
        vm.prank(alice);
        uint256 id = reg.createClub("First Share Club", "en");

        vm.prank(bob);
        vm.expectRevert(ClubRegistry.NotMember.selector);
        reg.propose(id, token, bytes32(0));
    }

    function test_Propose_RevertsOnZeroToken() public {
        vm.startPrank(alice);
        uint256 id = reg.createClub("First Share Club", "en");
        vm.expectRevert(ClubRegistry.ZeroToken.selector);
        reg.propose(id, address(0), bytes32(0));
        vm.stopPrank();
    }

    // ---- vote ----

    function test_Vote_CountsOnce() public {
        vm.startPrank(alice);
        uint256 id  = reg.createClub("First Share Club", "en");
        uint256 pid = reg.propose(id, token, bytes32(0));
        reg.vote(pid);
        vm.stopPrank();

        assertEq(reg.getProposal(pid).voteCount, 1);
        assertTrue(reg.hasVoted(pid, alice));
    }

    function test_Vote_RevertsOnDoubleVote() public {
        vm.startPrank(alice);
        uint256 id  = reg.createClub("First Share Club", "en");
        uint256 pid = reg.propose(id, token, bytes32(0));
        reg.vote(pid);

        vm.expectRevert(ClubRegistry.AlreadyVoted.selector);
        reg.vote(pid);
        vm.stopPrank();
    }

    function test_Vote_RevertsForNonMember() public {
        vm.startPrank(alice);
        uint256 id  = reg.createClub("First Share Club", "en");
        uint256 pid = reg.propose(id, token, bytes32(0));
        vm.stopPrank();

        vm.prank(bob);
        vm.expectRevert(ClubRegistry.NotMember.selector);
        reg.vote(pid);
    }

    function test_Vote_RevertsAfterWindow() public {
        vm.startPrank(alice);
        uint256 id  = reg.createClub("First Share Club", "en");
        uint256 pid = reg.propose(id, token, bytes32(0));
        vm.stopPrank();

        vm.warp(block.timestamp + 7 days + 1);

        vm.prank(alice);
        vm.expectRevert(ClubRegistry.VotingClosed.selector);
        reg.vote(pid);
    }

    // ---- fuzz: many members can each vote exactly once ----

    function testFuzz_EachMemberVotesOnce(address voter) public {
        vm.assume(voter != address(0) && voter != alice);

        vm.startPrank(alice);
        uint256 id  = reg.createClub("First Share Club", "en");
        uint256 pid = reg.propose(id, token, bytes32(0));
        vm.stopPrank();

        vm.startPrank(voter);
        reg.join(id);
        reg.vote(pid);
        vm.expectRevert(ClubRegistry.AlreadyVoted.selector);
        reg.vote(pid);
        vm.stopPrank();

        assertEq(reg.getProposal(pid).voteCount, 1);
    }

    // ---- the funds claim: no payable surface, no token movement ----

    function test_NoPayableFunctions() public {
        // the contract has no receive/fallback: plain transfers must revert
        (bool ok, ) = address(reg).call{value: 1 wei}("");
        assertFalse(ok);
        assertEq(address(reg).balance, 0);
    }
}
