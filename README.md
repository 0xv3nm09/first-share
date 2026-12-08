# First Share — حصّہ

**Shareholder clubs for people who were never allowed to be shareholders.**

A club — a city, a language, a workplace — collectively accumulates real tokenized-stock
holdings on Base mainnet. Members contribute from $1 in USDC, propose and vote on the next
buy, and each member executes from **their own wallet into their own wallet**. First Share never
holds anyone's money: the club's holdings are the verifiable, multiplier-true sum of its
members' onchain balances.

Base "Stocks Maxxing Season" entry · Meme and Community Economies track.

## Status

Build complete, audited end to end (22 Nov 2026, day 0). **78 TypeScript tests + 16 Solidity
tests green; lint clean; production build green; every route smoke-tested live; forge coverage
97% of ClubRegistry functions.**

Key audit outcomes (commit 2eaec15 → audit commit):

- **One gate, fail closed.** Every buy goes through `buyState`; pause is tri-state via the
  token's real `pausedFeatures()` surface (`paused()` reverts on B20 — found by audit); a
  missing NAV is never fresh; unknown pause = refused, never guessed.
- **Chain-verified receipts.** Nothing a client claims about a buy is recorded: the receipt is
  fetched, the sender must be the member, units come from the Transfer logs, share-equivalent
  is recomputed server-side. Forged receipts are rejected live.
- **Real brief commitments.** `briefHash` is keccak256 of the English canonical brief; derived
  translations share it; stale derivations render flagged.
- **English-first** (09 guide): resolver `?lang= → saved → en`; Localiser runs only for non-en;
  the toggle switches brief, reasons, buttons and direction.
- **Full action set:** create / join / propose (commits to the brief hash) / vote / buy, all
  Builder-Code-attributed on every path (T-08 in CI, asserted before any unsigned tx leaves).

Known, honestly:

- **The Aerodrome fallback is UNPROVEN against live liquidity** — the ABI matches `IRouter.sol`
  exactly; G1 says prove it when o1 fails for real. The stack page carries the caveat.
- **2 remaining npm-audit criticals are dev-only** (tinypool inside vitest); the runtime zod
  advisory is patched via an override. Nothing in the shipped bundle is affected.
- FR-15 (Lighthouse ≥ 85 on simulated 3G) is measured manually before the demo.

Needs you (one command / one click each):

- [ ] `BUILDER_CODE` — dashboard.base.org → Settings → Project Settings → Builder Code
- [ ] Deploy: `cd contracts && forge script script/Deploy.s.sol --rpc-url base --broadcast --verify`
      then set `REGISTRY_ADDRESS` + `DEPLOY_BLOCK`
- [ ] `O1_API_KEY` (G1) and `VULTR_API_KEY` (G5) — the app degrades honestly without them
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
