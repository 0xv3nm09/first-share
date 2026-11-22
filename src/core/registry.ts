// ClubRegistry ABI + types — matches contracts/ClubRegistry.sol (solidity guide §3).
// Hand-written here; regenerate with `forge inspect ClubRegistry abi` after any
// contract change and diff against this file (see contracts/README.md).

import type { Address, Hash } from "viem";

export const CLUB_REGISTRY_ABI = [
  // ---- writes ----
  {
    type: "function",
    name: "createClub",
    stateMutability: "nonpayable",
    inputs: [
      { name: "name", type: "string" },
      { name: "lang", type: "string" },
    ],
    outputs: [{ name: "clubId", type: "uint256" }],
  },
  {
    type: "function",
    name: "join",
    stateMutability: "nonpayable",
    inputs: [{ name: "clubId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "propose",
    stateMutability: "nonpayable",
    inputs: [
      { name: "clubId", type: "uint256" },
      { name: "token", type: "address" },
      { name: "briefHash", type: "bytes32" },
    ],
    outputs: [{ name: "proposalId", type: "uint256" }],
  },
  {
    type: "function",
    name: "vote",
    stateMutability: "nonpayable",
    inputs: [{ name: "proposalId", type: "uint256" }],
    outputs: [],
  },
  // ---- views ----
  {
    type: "function",
    name: "isMember",
    stateMutability: "view",
    inputs: [
      { name: "", type: "uint256" },
      { name: "", type: "address" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "hasVoted",
    stateMutability: "view",
    inputs: [
      { name: "", type: "uint256" },
      { name: "", type: "address" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "VOTE_WINDOW",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint64" }],
  },
  {
    type: "function",
    name: "MAX_NAME",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "MAX_LANG",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "clubCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "proposalCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "getClub",
    stateMutability: "view",
    inputs: [{ name: "clubId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "lang", type: "string" },
          { name: "creator", type: "address" },
          { name: "createdAt", type: "uint64" },
          { name: "memberCount", type: "uint32" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "getProposal",
    stateMutability: "view",
    inputs: [{ name: "proposalId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "clubId", type: "uint256" },
          { name: "token", type: "address" },
          { name: "briefHash", type: "bytes32" },
          { name: "proposer", type: "address" },
          { name: "closesAt", type: "uint64" },
          { name: "voteCount", type: "uint32" },
        ],
      },
    ],
  },
  // ---- events (the indexer reads these, not storage) ----
  {
    type: "event",
    name: "ClubCreated",
    inputs: [
      { name: "clubId", type: "uint256", indexed: true },
      { name: "creator", type: "address", indexed: true },
      { name: "name", type: "string", indexed: false },
      { name: "lang", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Joined",
    inputs: [
      { name: "clubId", type: "uint256", indexed: true },
      { name: "member", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "Proposed",
    inputs: [
      { name: "proposalId", type: "uint256", indexed: true },
      { name: "clubId", type: "uint256", indexed: true },
      { name: "token", type: "address", indexed: true },
      { name: "proposer", type: "address", indexed: false },
      { name: "briefHash", type: "bytes32", indexed: false },
      { name: "closesAt", type: "uint64", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Voted",
    inputs: [
      { name: "proposalId", type: "uint256", indexed: true },
      { name: "clubId", type: "uint256", indexed: true },
      { name: "voter", type: "address", indexed: true },
    ],
  },
] as const;

export type RegistryConfig = {
  address: Address;
  fromBlock: bigint;
  rpcUrl: string;
};

/** Registry config from env. Returns null when not configured yet (pre-deploy demo mode). */
export function registryConfigFromEnv(): RegistryConfig | null {
  const address = process.env.REGISTRY_ADDRESS as Address | undefined;
  if (!address) return null;
  const fromBlock = BigInt(process.env.DEPLOY_BLOCK ?? "0");
  const rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org";
  return { address, fromBlock, rpcUrl };
}

export type ClubRecord = {
  id: number;
  name: string;
  lang: string;
  creator: Address;
  createdAt: number;
  memberCount: number;
};

export type ProposalRecord = {
  id: number;
  clubId: number;
  token: Address;
  briefHash: Hash;
  proposer: Address;
  closesAt: number;
  voteCount: number;
};
