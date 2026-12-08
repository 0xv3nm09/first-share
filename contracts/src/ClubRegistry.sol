// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title ClubRegistry
/// @notice Coordination layer for First Share shareholder clubs.
/// @dev HOLDS NO FUNDS BY DESIGN. No payable functions, no token transfers,
///      no external calls. Members hold their own assets in their own wallets;
///      a club's "holdings" are computed off-chain by summing member balances.
///      There is no owner and no upgrade path: deploy a new one if it changes.
contract ClubRegistry {
    // ---------------------------------------------------------------
    // Types
    // ---------------------------------------------------------------

    struct Club {
        string  name;
        string  lang;       // BCP-47, e.g. "ur", "en", "es-MX"
        address creator;
        uint64  createdAt;  // unix seconds, UTC
        uint32  memberCount;
    }

    struct Proposal {
        uint256 clubId;
        address token;      // B20 contract address
        bytes32 briefHash;  // keccak256 of the committee brief
        address proposer;
        uint64  closesAt;
        uint32  voteCount;
    }

    // ---------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------

    Club[]     private _clubs;
    Proposal[] private _proposals;

    /// @notice clubId => address => membership
    mapping(uint256 => mapping(address => bool)) public isMember;

    /// @notice proposalId => address => has already voted
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    uint64  public constant VOTE_WINDOW = 7 days;
    uint256 public constant MAX_NAME    = 64;
    uint256 public constant MAX_LANG    = 8;

    // ---------------------------------------------------------------
    // Events — the indexer reads these, not storage
    // ---------------------------------------------------------------

    event ClubCreated(uint256 indexed clubId, address indexed creator, string name, string lang);
    event Joined(uint256 indexed clubId, address indexed member);
    event Proposed(
        uint256 indexed proposalId,
        uint256 indexed clubId,
        address indexed token,
        address proposer,
        bytes32 briefHash,
        uint64  closesAt
    );
    event Voted(uint256 indexed proposalId, uint256 indexed clubId, address indexed voter);

    // ---------------------------------------------------------------
    // Errors — cheaper than require strings
    // ---------------------------------------------------------------

    error BadName();
    error BadLang();
    error NoSuchClub();
    error NoSuchProposal();
    error AlreadyMember();
    error NotMember();
    error AlreadyVoted();
    error VotingClosed();
    error ZeroToken();

    // ---------------------------------------------------------------
    // Writes
    // ---------------------------------------------------------------

    /// @notice Create a club. The creator becomes its first member.
    function createClub(string calldata name, string calldata lang)
        external
        returns (uint256 clubId)
    {
        uint256 n = bytes(name).length;
        uint256 l = bytes(lang).length;
        if (n == 0 || n > MAX_NAME) revert BadName();
        if (l == 0 || l > MAX_LANG) revert BadLang();

        clubId = _clubs.length;
        _clubs.push(Club({
            name:        name,
            lang:        lang,
            creator:     msg.sender,
            createdAt:   uint64(block.timestamp),
            memberCount: 1
        }));
        isMember[clubId][msg.sender] = true;

        emit ClubCreated(clubId, msg.sender, name, lang);
        emit Joined(clubId, msg.sender);
    }

    /// @notice Join an existing club.
    function join(uint256 clubId) external {
        if (clubId >= _clubs.length) revert NoSuchClub();
        if (isMember[clubId][msg.sender]) revert AlreadyMember();

        isMember[clubId][msg.sender] = true;
        _clubs[clubId].memberCount += 1;

        emit Joined(clubId, msg.sender);
    }

    /// @notice Propose a tokenized stock for the club to buy next.
    /// @param briefHash keccak256 of the committee brief, so the off-chain
    ///        text can be proven to be the one that existed at proposal time.
    function propose(uint256 clubId, address token, bytes32 briefHash)
        external
        returns (uint256 proposalId)
    {
        if (clubId >= _clubs.length) revert NoSuchClub();
        if (!isMember[clubId][msg.sender]) revert NotMember();
        if (token == address(0)) revert ZeroToken();

        uint64 closesAt = uint64(block.timestamp) + VOTE_WINDOW;

        proposalId = _proposals.length;
        _proposals.push(Proposal({
            clubId:     clubId,
            token:      token,
            briefHash:  briefHash,
            proposer:   msg.sender,
            closesAt:   closesAt,
            voteCount:  0
        }));

        emit Proposed(proposalId, clubId, token, msg.sender, briefHash, closesAt);
    }

    /// @notice Vote for a proposal. One vote per member per proposal,
    ///         enforced here rather than in the app.
    function vote(uint256 proposalId) external {
        if (proposalId >= _proposals.length) revert NoSuchProposal();

        Proposal storage p = _proposals[proposalId];

        if (block.timestamp >= p.closesAt)         revert VotingClosed();
        if (!isMember[p.clubId][msg.sender])       revert NotMember();
        if (hasVoted[proposalId][msg.sender])      revert AlreadyVoted();

        hasVoted[proposalId][msg.sender] = true;
        p.voteCount += 1;

        emit Voted(proposalId, p.clubId, msg.sender);
    }

    // ---------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------

    function clubCount() external view returns (uint256) {
        return _clubs.length;
    }

    function proposalCount() external view returns (uint256) {
        return _proposals.length;
    }

    function getClub(uint256 clubId) external view returns (Club memory) {
        if (clubId >= _clubs.length) revert NoSuchClub();
        return _clubs[clubId];
    }

    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        if (proposalId >= _proposals.length) revert NoSuchProposal();
        return _proposals[proposalId];
    }
}
