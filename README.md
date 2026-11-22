# Hissa — حصّہ

**Shareholder clubs for people who were never allowed to be shareholders.**

A club — a city, a language, a workplace — collectively accumulates real tokenized-stock
holdings on Base mainnet. Members contribute from $1 in USDC, propose and vote on the next
buy, and each member executes from **their own wallet into their own wallet**. Hissa never
holds anyone's money: the club's holdings are the verifiable, multiplier-true sum of its
members' onchain balances.

Base "Stocks Maxxing Season" entry · Meme and Community Economies track.

## Status

Day 0 of the 13-day build (22 Nov 2026). Spec lives in `../stocksmaxxing-04-build-workbook_1.md`
— where any doc disagrees with the workbook, the workbook wins.

- [x] Deterministic market-state core: universe fetch (`page_size=500`), 26h staleness bound,
      verdicts (FRESH/STALE/PAUSED), multiplier-true share arithmetic — 28 unit tests green
- [x] Builder Code attribution helper (ERC-8021 via `ox`), byte-for-byte verified against the
      official docs example — T-08 in CI
- [x] `ClubView` contract + cold-start demo replay (real mainnet data, Urdu brief, the
      weekend-stale disabled-buy state — UC-01 + UC-05 on the default path)
- [x] FR-12 module boundaries enforced by ESLint: `core/**` imports no model client;
      `committee/**` imports no chain-writing client
- [ ] o1 route (G1), committee run (G5), Builder Code registered (G2), ClubRegistry (G3/G4)

## Run

```bash
npm install
cp .env.example .env.local   # set BUILDER_CODE after registering at dashboard.base.org
npm run dev                  # http://localhost:3000
npm test                     # vitest, 28 tests
npm run lint
npm run build
```

## Architecture in one line

**Code owns the facts; models own the language.** Prices, multipliers, staleness,
eligibility, vote tallies and every transaction parameter are computed by deterministic
code. No model output is ever parsed into a transaction parameter (FR-12) — that absence of
an edge is the security property, and the weekend-stale "buy disabled with a reason" state
is where it shows.

## Stack

Next.js 16 (App Router, TS) · viem 2.58.4 · wagmi 3.7.11 · ox 1.8.19 · @base-org/account 2.6.0
· Vultr inference (committee, day 2) · SQLite indexer (day 5) · Foundry + Solidity 0.8.28 for
`ClubRegistry` (day 4) · Vercel.

## License

MIT.
