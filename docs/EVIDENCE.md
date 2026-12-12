# Evidence — criterion → what we do → how to check it

Nothing on this page asks to be taken on trust. Every row ends in a command you
can run or a file you can open.

**Status:** ✅ verified here · ⚠️ partial, gap named · ❌ not yet true.

---

## 1. The judging criteria

| Criterion | What First Share does | Proof | Status |
| --- | --- | --- | --- |
| **Traction (50%)** — real usage, verified onchain | Live on mainnet: registry [`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34) deployed and verified, 2 clubs created, 2 proposals committed with their brief hashes, 1 vote recorded and **1 receipt-verified buy** (tx `0xf48ae3c9…`, block 69,526,868) — 4 transactions attributed to `bc_ddtgtqp6` and 9 earlier ones carrying a placeholder that does not count. Non-custodial design multiplies transactions: 30 members produce 30 joins, 30 votes, 30 buys, not one pooled buy | [`../evidence/attribution.json`](../evidence/attribution.json); open any hash on BaseScan | ✅ **live** — 2 clubs, 2 members, **1 receipt-verified buy**; 4 transactions attributed |
| **Product (25%)** — utility, creativity, execution | One fail-closed gate with seven named refusals; custody impossible by contract shape; model/transaction boundary enforced by lint | `npm run evidence` → 82 passed; `npx eslint .` | ✅ |
| **Build in public (25%)** | Dated in-repo log written as the work happened, with the days things were found to be wrong | [`BUILD_LOG.md`](BUILD_LOG.md); `git log --date=short --format='%ad %s'` | ⚠️ in-repo log genuine; public cadence not kept |

---

## 2. The claims, one command each

These are the sentences this project makes about itself. Each is checkable
without reading the code.

| Claim | Check | Expected |
| --- | --- | --- |
| The club can never hold your money | `grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol` | `0` |
| …and cannot move a token either | `grep -cE '\.call\{\|\.transfer\(\|\.send\(\|delegatecall' contracts/src/ClubRegistry.sol` | `0` |
| …and nobody can seize or upgrade it | `grep -ci 'onlyOwner\|Ownable\|initializer\|upgradeTo' contracts/src/ClubRegistry.sol` | `0` |
| No model can reach a transaction | `npx eslint .` | passes — the boundary is `no-restricted-imports`, so a violation fails the build |
| The suite proves what it claims | `npm run evidence` | `82/82 passed`, `all_ok: true`, written to `evidence/tests.json` |
| The suite does not depend on the network | disconnect, then `npm test` | still 82 passed — upstream and chain reads are stubbed |
| A refused buy returns no transaction | `npm test -- buy-intent` | every refusal path asserts `transactions` is undefined |
| Internal errors do not cross the API edge | `npm test -- buy-intent` | the `MARKET_DATA_UNAVAILABLE` case asserts the upstream message is absent from the response |
| Every figure in the posters comes from the repo | `python3 scripts/facts.py` | prints each fact with its source; raises if the recorded test run was not green |

---

## 3. Deliverables

| Deliverable | Where | Status |
| --- | --- | --- |
| Public repository with setup instructions | this repo · [`RUN-GUIDE.md`](RUN-GUIDE.md) | ⚠️ private until submission |
| Open-source licence at root | [`../LICENSE`](../LICENSE) — MIT | ✅ |
| Zero-key path a judge can run cold | `npm install && npm run start` | ✅ |
| Deployed contract, verified | [`../contracts/deployments/base-mainnet.json`](../contracts/deployments/base-mainnet.json) | ✅ [`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34) |
| Live URL | https://first-share.vercel.app | ✅ |
| Demo video + X post tagging @buildonbase | — | ❌ |
| Submission form | — | ❌ |
| Architecture, with trust zones | [`ARCHITECTURE.md`](ARCHITECTURE.md) | ✅ |
| System card with code-enforced boundaries | [`../SYSTEM_CARD.md`](../SYSTEM_CARD.md) | ✅ |
| Machine artifacts documents render from | [`../evidence/`](../evidence/) | ✅ `tests.json` + `attribution.json` |

---

## 4. The 60-second tour

For a reviewer with one minute. Works with no wallet, no account and no keys.

```bash
git clone <repo> && cd first-share && npm install && npm run start
```

1. **Open `/club/replay-dollar-club`.** Holdings render cold — no wallet, no
   sign-in. This is a replay of real mainnet data captured Sun 22 Nov 09:00 UTC,
   and the page says so, dated to its capture rather than to your clock.
2. **Tap `⌃` on any holding.** The Inspector opens on three tabs: *Calls* (the
   exact API and RPC calls that produced the number), *Derivation* (units ×
   multiplier ÷ 10^decimals, step by step), *Proof* (token contract, NAV feed,
   freshness bound). This is the answer to "where did that number come from",
   for every number on the page.
3. **Scroll to the buy panel.** It is disabled, with a written reason — the
   replay was captured on a Sunday, so the gate refuses `STALE_FEED` and says
   when buying reopens. **This is the product working.** Refusing in writing is
   the feature.
4. **Open `/stack`.** Every layer's live status: what is configured, what is
   degraded and why, rule-hit counters, and the attribution coverage meter.

Then, if you want the single strongest claim in one line:

```bash
grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol   # 0
```

That zero is the whole custody story.

---

## 5. What we are not claiming

- **One execution venue.** The buy works through o1, which B20 whitelists. The
  Aerodrome fallback is unreachable by design, so there is one route, not two.
- **Two clubs, two members.** The machinery is proven; it is not yet a crowd.
- **`attribution.json` is not independently re-verified by CI** — the runner has
  no chain access. Every hash is one click from BaseScan; check it there.
- **Two clubs, two members, one buy.** The loop is proven; it is not yet a crowd.
- **Foundry tests are declared, not verified in CI yet** — 16 test functions in
  `contracts/test/ClubRegistry.t.sol`, run with `make test-contracts`.
- **No community.** The build-in-public award is community-voted and there is no
  assembled audience to vote.
