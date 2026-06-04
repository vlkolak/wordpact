// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title WordPact — Informal on-chain agreements with optional stake
contract WordPact {
    enum Status { Pending, Active, Completed, Voided }

    struct Pact {
        address party1;
        address party2;
        string terms;
        string category;
        uint256 stake; // optional USDC stake (each party stakes half)
        uint256 party1Staked;
        uint256 party2Staked;
        Status status;
        uint256 createdAt;
        uint256 activatedAt;
    }

    Pact[] public pacts;
    mapping(address => uint256[]) public myPacts;
    uint256 public totalPacts;

    event PactProposed(uint256 indexed id, address party1, address party2, uint256 stake);
    event PactActivated(uint256 indexed id);
    event PactCompleted(uint256 indexed id);
    event PactVoided(uint256 indexed id, address by);

    function create(
        address party2,
        string calldata terms,
        string calldata category,
        uint256 totalStake
    ) external payable returns (uint256) {
        require(party2 != msg.sender, "Cannot pact yourself");
        require(bytes(terms).length > 0, "No terms");
        if (totalStake > 0) {
            require(msg.value == totalStake / 2, "Send half stake");
        }
        uint256 id = pacts.length;
        pacts.push(Pact(
            msg.sender, party2, terms, category, totalStake,
            msg.value, 0, Status.Pending, block.timestamp, 0
        ));
        myPacts[msg.sender].push(id);
        myPacts[party2].push(id);
        totalPacts++;
        emit PactProposed(id, msg.sender, party2, totalStake);
        return id;
    }

    function accept(uint256 id) external payable {
        Pact storage p = pacts[id];
        require(p.party2 == msg.sender, "Not party2");
        require(p.status == Status.Pending, "Not pending");
        if (p.stake > 0) {
            require(msg.value == p.stake / 2, "Send half stake");
            p.party2Staked = msg.value;
        }
        p.status = Status.Active;
        p.activatedAt = block.timestamp;
        emit PactActivated(id);
    }

    function complete(uint256 id) external {
        Pact storage p = pacts[id];
        require(p.party1 == msg.sender || p.party2 == msg.sender, "Not a party");
        require(p.status == Status.Active, "Not active");
        p.status = Status.Completed;
        if (p.stake > 0) {
            uint256 half = p.stake / 2;
            (bool ok1,) = p.party1.call{value: half}("");
            (bool ok2,) = p.party2.call{value: half}("");
            require(ok1 && ok2, "Refund failed");
        }
        emit PactCompleted(id);
    }

    function voidPact(uint256 id) external {
        Pact storage p = pacts[id];
        require(p.party1 == msg.sender || p.party2 == msg.sender, "Not a party");
        require(p.status == Status.Pending || p.status == Status.Active, "Not voidable");
        p.status = Status.Voided;
        if (p.party1Staked > 0) {
            (bool ok,) = p.party1.call{value: p.party1Staked}("");
            require(ok, "Refund p1 failed");
        }
        if (p.party2Staked > 0) {
            (bool ok,) = p.party2.call{value: p.party2Staked}("");
            require(ok, "Refund p2 failed");
        }
        emit PactVoided(id, msg.sender);
    }

    function getPact(uint256 id) external view returns (
        address party1, address party2, string memory terms, string memory category,
        uint256 stake, uint8 status, uint256 createdAt, uint256 activatedAt
    ) {
        Pact storage p = pacts[id];
        return (p.party1, p.party2, p.terms, p.category, p.stake, uint8(p.status), p.createdAt, p.activatedAt);
    }

    function getMyPactIds() external view returns (uint256[] memory) { return myPacts[msg.sender]; }
    function total() external view returns (uint256) { return pacts.length; }
}
