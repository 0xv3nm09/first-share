// The real mainnet record of this submission — single source for every page
// that shows "this is live, verify it". Addresses are permanent mainnet facts,
// so hardcoding them here is honest and exact (they ARE the deployment).
export const MAINNET = {
  chainId: 8453,
  registry: "0x69920F147E4b6DAe1694fD278854B89C70500d34" as const,
  deployTx: "0x4be4e5d48b0bf9749fe4d8eeaf32f928fc512e38f5dd421004596c408e00d98f" as const,
  deployBlock: 69147077,
  deployedAt: "2026-12-11",
  firstClub: {
    id: 0,
    name: "First Share Club",
    createTx: "0x5216144954e94c3e7dd0feb3fcd53d5ea96b3e73d3e02d1f7bf8762e02612c1b" as const,
  },
  proposal: {
    id: 0,
    token: "NVDAc",
    tx: "0x26ec299d4b363b99c0f57e9d3585101a2049096cb4ef9fe72f4a671b452bace1" as const,
    voteTx: "0x67e03aff5550dfa322484b50bb10534651777b45877d147d65129280d2030d60" as const,
  },
  buy: {
    tx: "0xf48ae3c941aaed6aad8b90645908cee2ebac0b03e9ba1e31ef9340014f2c3b7e" as const,
    token: "NVDAc",
    shareEquivalent: "0.00677881",
  },
  basescan: {
    address: (a: string) => `https://basescan.org/address/${a}`,
    tx: (t: string) => `https://basescan.org/tx/${t}`,
    token: (t: string) => `https://basescan.org/token/${t}`,
  },
} as const;
