# Hissa — حصّہ

**Shareholder clubs for people who were never allowed to be shareholders.**

A club — a city, a language, a workplace — collectively accumulates real tokenized-stock
holdings on Base mainnet. Members contribute from $1 in USDC, propose and vote on the next
buy, and each member executes from **their own wallet into their own wallet**. Hissa never
holds anyone's money: the club's holdings are the verifiable, multiplier-true sum of its
members' onchain balances.

Base "Stocks Maxxing Season" entry · Meme and Community Economies track.

## Status

Build complete in code (22 Nov 2026, day 0). **47 TypeScript tests + 16 Solidity tests green;
lint clean; production build green; all routes smoke-tested live.**

- [x] Deterministic market-state core: universe fetch (`page_size=500`), 26h staleness bound,
      verdicts (FRESH/STALE/PAUSED, pause only ever from the contract read), multiplier-true
      share arithmetic
- [x] Builder Code attribution (ERC-8021 via `ox`), byte-for-byte verified against the official
      docs example; every outbound path funnels through `tx-builder.ts`; T-08 asserted in CI
- [x] `ClubView` contract + cold-start demo replay (real mainnet data, Urdu brief, weekend-stale
      disabled-buy state — UC-01 + UC-05 on the default path)
- [x] FR-12 enforced by ESLint: `core/**` imports no model client; `committee/**` imports no
      chain-writing client — there is no code path from a model to a transaction
- [x] Committee pipeline: Scout → Validate (hallucinated tickers dropped) → Explainer →
      numeric-consistency check (invented figures rejected, one regeneration, then deterministic
      template brief) → Localiser; degrades to template on any model failure
- [x] Execution: o1 route builder (primary) + Aerodrome-direct fallback (router must be
      env-set AND verified on-chain before quoting); slippage default 100 bps, hard cap 300
- [x] Gates fire on the live path: eligibility → 403, stale feed → 409 with typed reason
      (verified live: `STALE_FEED, navAgeHours 38` on a Saturday)
- [x] `ClubRegistry.sol` (16 Foundry tests incl. the no-payable funds claim) + deploy script
- [x] Pages: home (demo club), club page with act/buy panels, leaderboard, /stack system-state,
      OG share cards (FR-13)

Needs you (one command / one click each):

- [ ] `BUILDER_CODE` — register at dashboard.base.org → Settings → Project Settings → Builder Code
- [ ] Deploy: `cd contracts && forge script script/Deploy.s.sol --rpc-url base --broadcast --verify`
      then set `REGISTRY_ADDRESS` + `DEPLOY_BLOCK`
- [ ] `O1_API_KEY` (G1) and `VULTR_API_KEY` (G5) — the app degrades gracefully without them
- [ ] Seed a real club on mainnet and share the link (G6)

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
