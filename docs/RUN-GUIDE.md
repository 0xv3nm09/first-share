# Run Guide

Zero to running. Everything here works with **no credentials** — that is the point.

## Prerequisites

- Node 20+ (repo built on v22)
- npm 10+
- Foundry, only to work on the contract (`curl -L https://foundry.paradigm.xyz | bash && foundryup`)

## 1. Install and run

```bash
make setup           # npm install + fetches forge-std for the contracts
# or by hand:
npm install          # ~60s
cd contracts && forge install foundry-rs/forge-std --no-git && cd ..
cp .env.example .env.local   # already done if .env.local exists
npm run dev          # http://localhost:3000
```

Open **http://localhost:3000**. You land on the demo club with real recorded
mainnet data — no wallet, no keys, no network calls required for the first screen.

## 2. What works with blank keys

| Key blank | Behaviour |
|---|---|
| `BUILDER_CODE` | Set to a dev placeholder so the app boots. **Attributes to nothing — replace before any real transaction.** |
| `REGISTRY_ADDRESS` | Club actions (create/join/propose/vote) render disabled. Expected until the contract is deployed. |
| `O1_API_KEY` | Buy route falls back to the direct Aerodrome path, flagged `degradedFrom: "o1"` in the response. |
| `VULTR_API_KEY` | Committee skips the model calls and serves the deterministic template brief. No tokens spent. |

## 3. What to look at

1. **Landing / club page** — holdings render cold, with no wallet. Note the capture
   timestamp: the demo is a replay of real mainnet data and says so, rather than
   pretending to be live.
2. **The `⌃` on any holding row** — opens the Inspector. Three tabs: the upstream
   calls that produced the number, the arithmetic that derived it, the onchain proof.
   Bottom sheet on mobile, right drawer on desktop, `Esc` to close.
3. **The disabled buy** — the refusal states its reason in plain words with the
   timestamp that caused it. Resize to under 560px: the holdings table becomes
   stacked records rather than overflowing.
4. **`/stack`** — live system state: chain, contract, attribution coverage, the
   feed gate, rule-hit counters per refusal reason.
5. **`/clubs`** and **`/create`** — the leaderboard and the club creation form.

## 4. Checks

```bash
npx tsc --noEmit     # types
npx eslint .         # lint
npm test             # 85 TypeScript tests
cd contracts && forge test   # 16 Solidity tests
```

All four must be green before a push.

## 5. Timings and cost

| Step | Time | Cost |
|---|---|---|
| `npm install` | ~60s | — |
| `npm run dev` first compile | ~5s | — |
| Full test suite | ~6s | — |
| Committee run (with `VULTR_API_KEY`) | <8s | ~$0.002 |
| Contract deploy to Base mainnet | ~30s | well under $1 |

## 6. Troubleshooting

**`Cannot find module '@rollup/rollup-...'`** — `node_modules` was installed on a
different OS or architecture. `rm -rf node_modules package-lock.json && npm install`.

**`BUILDER_CODE is not set`** — the buy route refuses rather than broadcasting an
un-attributed transaction. That refusal is deliberate. Set the key.

**Holdings show `STALE` on a weekday** — correct if the NAV feed is genuinely more
than 26 hours old. The demo fixture renders as of its capture moment, so it does not
drift against the wall clock.

**Club actions greyed out** — `REGISTRY_ADDRESS` is unset. Expected before deploy.
