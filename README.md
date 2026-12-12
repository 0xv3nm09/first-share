# First Share — a club buys real stocks together, and never holds your money

[![CI](https://github.com/0xv3nm09/first-share/actions/workflows/ci.yml/badge.svg)](https://github.com/0xv3nm09/first-share/actions/workflows/ci.yml)
![tests 104 passing](https://img.shields.io/badge/tests-104%20passing-1f8a63)
![custody impossible](https://img.shields.io/badge/payable%20functions-0-1f8a63)
![refusals named](https://img.shields.io/badge/refusals-7%20named-b8860b)
![model to transaction paths](https://img.shields.io/badge/model%E2%86%92transaction%20paths-0-1f8a63)
![license MIT](https://img.shields.io/badge/license-MIT-444)

<p align="center">
  <img src="docs/media/first-share-banner.png" width="820"
       alt="First Share banner. Headline: a club buys real stocks together — it can never hold your money. Members propose, vote and buy from their own wallets into their own wallets; a club's holdings are the multiplier-true sum of member balances read from chain, never a pooled treasury, because the registry has no way to receive, hold or move a token at all. A panel titled CLUBREGISTRY.SOL — THE WHOLE CUSTODY STORY shows zero payable functions, zero token transfers or external calls, and zero owner, admin or upgrade path, each checkable with a single grep. Beside it, every buy passes one gate with seven named refusals: eligibility, pause (tri-state), reference price, freshness within 26 hours, liquidity, and market reachable. Figures across the bottom: 88 TypeScript tests, 16 Solidity tests, $1 minimum buy, 300 bps slippage cap, and zero dollars ever held." />
</p>

Groups invest together all the time — a savings circle, a team, a few friends
with a spreadsheet — and in every one of them somebody ends up holding the
money while the group decides. That person is the risk, and it is why most
informal investment groups stay informal.

**First Share removes that person.** The club proposes, commits its case in
writing and votes, all on chain. Then each member who wants in executes their
own buy from their own wallet, and the shares stay there. The club's holdings
are not a balance we keep: they are the multiplier-true sum of the members'
own on-chain balances, read fresh from Base.

> Tokenisation already made a share divisible — anyone can buy a dollar of one
> alone. What it did not make safe is deciding *together*. That is the part
> this builds.

**Live:** <https://first-share.vercel.app> · **Contract:**
[`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34)
on Base mainnet, deployed in block 69,147,077 · **Builder Code:** `bc_ddtgtqp6`

Built for Base's Stocks Maxxing Season. No wallet is needed to inspect
anything: [`/records`](https://first-share.vercel.app/records) carries every
on-chain transaction with what it proves, and
[`/stack`](https://first-share.vercel.app/stack) carries the gate's live state
and the limits we have not solved.

What makes that safe is not a promise. `ClubRegistry.sol` has **no payable
function, no token transfer, no external call, and no owner or upgrade path** —
so there is nothing to drain, nothing to rug, and nobody to trust, including us.
And a buy that should not happen does not happen quietly: one gate, seven named
refusals, each rendered as a sentence a person can act on.

**Live on Base mainnet.** `ClubRegistry` is deployed and in use at
[`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34)
(block 69,147,077). Two clubs, two proposals, one counted vote. Three of those
transactions — create, propose and vote on club 1 — carry the registered
Builder Code `bc_ddtgtqp6`; the hashes are in
[`evidence/attribution.json`](evidence/attribution.json), each one click from
BaseScan.

> Built for Base **Stocks Maxxing Season**, 22 Nov – 12 Dec 2026. Tokenised
> equities are Coinbase B20 instruments issued by Coinbase Onchain SPV Ltd
> (ADGM) under Reg S — not available to US persons, which this app enforces as
> the first condition in the gate rather than as a checkbox.

**Docs:** [Architecture](docs/ARCHITECTURE.md) (trust zones, the gate, the model
boundary) · [System card](SYSTEM_CARD.md) (hard boundaries and known limits) ·
[Evidence](docs/EVIDENCE.md) (every claim with a command) ·
[Design](docs/DESIGN.md) · [Run guide](docs/RUN-GUIDE.md) · [Deploy](docs/DEPLOY-VERCEL.md) ·
[Build log](docs/BUILD_LOG.md)

---

## The Base surface, and how First Share uses it

| Capability | How it is used here |
| --- | --- |
| **Coinbase Tokenized Stocks API** (`api.coinbase.com/v1/tokenized-stocks`) | The whole universe, paginated at `page_size=500` until exhausted — a truncated market must never look complete. `multiplier` and `decimals` drive all share arithmetic; `nav_price` is treated as a reference value, never as an executable price |
| **`GET /nav-feeds`** | Folded into the universe fetch as additive enrichment. A token without an official Chainlink NAV feed is refused `NO_REFERENCE_PRICE` — not given a false weekend story |
| **B20 token contracts** (on-chain) | `pausedFeatures()` read per token via `eth_call`. **`paused()` does not exist on B20 and reverts** — finding F1 in the feedback log; it had silently blocked every token |
| **Builder Codes (ERC-8021)** | `Attribution.toDataSuffix` from `ox/erc8021`, passed **per call** on every `useWriteContract` — wagmi's `createConfig`-level `dataSuffix` is silently not applied to connector transactions (#5248). `assertAttributed` then decodes it back and throws rather than send an unattributed transaction |
| **Base mainnet (8453)** | `ClubRegistry` for coordination; members' own wallets for value. The server holds no key and signs nothing |
| **Smart wallets** (`@base-org/account`) | Passkey sign-in — no seed phrase for a first-time owner |
| **o1 Exchange** | Primary execution route, and the **only** one B20 permits: returns unsigned transactions plus a Permit2 EIP-712 payload, signed locally. Non-custodial, MEV-protected. First buy executed through it — [`0xf48ae3c9…`](https://basescan.org/tx/0xf48ae3c941aaed6aad8b90645908cee2ebac0b03e9ba1e31ef9340014f2c3b7e) |
| **Aerodrome** | Degraded fallback, wired with `degradedFrom: "o1"`. ABI-correct against the real `IRouter.sol` — but ⚠️ **unreachable by design**: B20 whitelists which venues may initiate a transfer, and Aerodrome is not one |
| **Brief committee** (two models over an OpenAI-compatible endpoint) | A scout picks from the fact set, an explainer writes the case in prose. Split deliberately: one model asked to both choose and justify will rationalise its own pick. Optional — with no endpoint configured, briefs come from a deterministic template that has its own tests, and the gate behaves identically either way |

---

<p align="center">
  <img src="docs/media/first-share-technical-poster.png" width="820"
       alt="First Share technical poster. Headline: code decides, the model only explains. A two-model committee reads the deterministic market state and writes the case for a stock in plain language; its output is prose and only prose, hashed into the on-chain proposal and never parsed into a transaction parameter, with lint rules making that boundary structural. Tiles across the top: zero payable functions in the registry, seven refusals each in writing, nine rules in code, 88 TypeScript tests all hermetic, four transactions attributed to builder code bc_ddtgtqp6, and two clubs live with one vote and one buy. One buy in run order: the committee writes prose checked against a fact set code built; the proposal fixes a keccak256 brief hash on chain so rewriting it breaks the hash; the vote is one member one vote over a seven-day window with no funds moving; the gate says no in seven ways, checking eligibility then pause then price then freshness then liquidity; and execution lands in the member's own wallet with attribution asserted before signing and the receipt re-read afterwards. Four named refusals shown in full: PAUSE_UNKNOWN when the RPC failed, held rather than assumed safe; NO_REFERENCE_PRICE when there is no official feed; STALE_FEED when a price is older than 26 hours, waiting for Monday; and MARKET_DATA_UNAVAILABLE when the market is unreadable and the gate cannot run. The honest note at the foot: B20 restricts which venues may initiate a transfer, three router routes revert empty while the quoter simulates the same swap, o1 is whitelisted and the buy went through it, so there is one execution route and not two." />
</p>

## How it works

```
market state (code)  →  committee (prose, checked)  →  briefHash on chain
                     →  vote  →  THE GATE  →  attributed unsigned tx
                     →  member signs  →  receipt verified on chain  →  indexed
```

**Code owns the facts; the model owns the language.** A two-model committee
(Scout → Validate → Explainer → numeric check) reads a fact set that *code*
built, drops any ticker that is not in the real universe, and writes a short
brief whose every number is re-checked against the facts. Its output is
prose and only prose — hashed into the on-chain proposal commitment, never
parsed into a transaction parameter.

That boundary is a lint rule, not a convention. `core/**` and `app/api/**`
cannot import the model client; `committee/**` cannot import viem, wagmi, or the
transaction and route builders. `npx eslint .` fails the build if any of those
is crossed. This is the structural answer to the prompt-injection class of
failure that drained an agent wallet of ~$150,000 in May 2026: the module that
can sign cannot import the module that can be talked to.

Full diagrams in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## The rules, and what each one stops

| Rule (enforced by the deterministic core) | What it stops |
| --- | --- |
| **One gate.** Every buy goes through `buyState`: eligibility → market readable → pause → reference price → freshness → liquidity, in that order. A refused state has no code path to a transaction. | The UI, or a model, or a stale fact talking the app into a bad buy. |
| **Tri-state pause, fail closed.** `pausedFeatures()` read from the token contract. `true` → refused; `null` (RPC failed) → refused as `PAUSE_UNKNOWN`. | A transient RPC failure silently converting a possibly-paused token into a buyable one. |
| **Official pricing only.** No Chainlink NAV feed → `NO_REFERENCE_PRICE`. Feed older than 26 h → `STALE_FEED`, with the age that caused it. | Buying on vibes, and weekend explanations about tokens that never had a price at all. |
| **An unreadable market is a refusal, not a 500.** Any upstream failure raises `MarketDataError` → `503 MARKET_DATA_UNAVAILABLE`, in plain words, with no internal error text crossing the API edge. | The one refusal that doesn't refuse in writing — and leaking server internals to a client. |
| **Chain-verified receipts.** A claimed buy is recorded only after fetching the receipt: sender must be the member, units come from the `Transfer` logs, share-equivalent recomputed server-side. | Anyone curling fake buys into the ledger — and us shipping an open traction-forging endpoint. |
| **Real brief commitments.** `briefHash` = keccak256 of the canonical brief, fixed on chain at proposal time. | Rewriting the committee's words after the fact while the commitment still matches. |
| **No model → transaction path.** ESLint module boundaries, enforced in CI. | Prompt injection ever causing a transfer. |
| **Attribution asserted, not hoped.** Every outbound transaction passes `assertAttributed` before signing. | A transaction that happened but scored zero traction. |
| **Bounded slippage.** Default 100 bps, hard cap 300, below 10 bps rejected visibly. | A bad fill, or a sandwich winning because nobody set a bound. |

---

## What happened in practice

Real outcomes, each found by running against reality rather than against tests.

- **B20 tokens venue-restrict transfers, and the simulator does not tell you.**
  Found while executing the first real buy: three independent router routes
  revert with *empty data* on USDC→NVDAc, while QuoterV2's internal simulation
  of the same swap succeeds. An empty revert from one router reads as a bad
  integration; the same empty revert from three, against a quoter that says
  yes, is a venue whitelist. The route builder's "o1 primary" design turned out
  to be the only correct one available.
- **`paused()` reverts on B20.** The fail-closed gate was silently refusing all
  415 tokens (the universe at the 22 Nov capture; it moves, and `/stack` reads
  the live count), because the standard OZ `paused()` view doesn't exist on these
  contracts — the real surface is `pausedFeatures()`. The gate was working
  perfectly and the product was entirely non-functional. Tests passed
  throughout; they stubbed the read.
- **The recorded replay aged against the wall clock.** On Wednesday 25 Nov, with
  the market open, the landing page claimed "closed for the weekend, 113 hours
  old" — true of the capture, false of the moment. Replays now render as of
  `replayAt`, pinned by a test.
- **An unreadable market returned an opaque 500.** Found on 11 Dec by running
  the suite with the network blocked: one test was reaching the live Coinbase
  API, so it passed or failed depending on where it ran. Behind it, a real
  defect — a market-data outage fell past every handled case to a generic 500
  that also relayed the raw error message to the client.
- **Invented figures get caught.** The committee's numeric check rejects any
  brief containing a number that was not in the fact set.

Each of these was found by running the system against reality, fixed, and
covered by a regression test where one was possible.

---

## Try it in two minutes — no wallet, no keys, no account

```bash
git clone https://github.com/0xv3nm09/first-share && cd first-share
npm install
npm run dev          # http://localhost:3000
```

Every key in `.env.example` is optional — copy it to `.env.local` if you want
to set any, or skip it entirely. (For a production build instead of dev:
`npm run build && npm run start`.) With no keys set, the app runs the recorded replay
replay: real mainnet data captured Sun 22 Nov 09:00 UTC, dated to its capture
rather than to your clock.

### For judges — the 60-second tour

1. **Open `/club/replay-dollar-club`.** Holdings render cold, with no wallet.
2. **Tap `⌃` on any holding** → the Inspector: *Calls* (the exact API and RPC
   calls behind the number), *Derivation* (units × multiplier ÷ 10^decimals,
   step by step), *Proof* (token contract, NAV feed, freshness bound).
3. **Scroll to the buy panel.** It is **disabled with a written reason** — the
   replay was captured on a Sunday, so the gate refuses `STALE_FEED` and says
   when buying reopens. *Refusing in writing is the feature, not a bug.*
4. **Open `/stack`** — every layer's live status: configured, degraded, and why.

Then the single strongest claim in one command:

```bash
grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol   # → 0
```

That zero is the whole custody story.

The replay club's buy panel is disabled on purpose. The replay it renders was
captured on a Sunday, so the gate refuses — and names which of the seven
conditions stopped it, with the figure that caused it: the last official price
was 33 hours old against a 26-hour bound, and buying reopens Monday. Open
`/club/0` to see a refusal written as a sentence rather than a code.

Screenshots are generated by `npm run shots`, which fails the build if any page
overflows horizontally or does not actually render. They are deliberately not
committed: they capture the replay fixture, whose member and holding counts are
illustrative, and a figure showing them beside this README's real traction
figures would read as a contradiction.

---

## Verify it yourself

Nothing here asks to be taken on trust.

```bash
npm run evidence    # runs the suite, writes evidence/tests.json → 88/88
npx eslint .        # also the model→transaction boundary; a breach fails CI
python3 scripts/facts.py   # every documented figure, next to its source
make test-contracts        # 16 Foundry tests
```

| Claim | Check | Expected |
| --- | --- | --- |
| Cannot hold your money | `grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol` | `0` |
| Cannot move a token | `grep -cE '\.call\{\|\.transfer\(\|\.send\(\|delegatecall' contracts/src/ClubRegistry.sol` | `0` |
| Nobody can seize or upgrade it | `grep -ci 'onlyOwner\|Ownable\|initializer\|upgradeTo' contracts/src/ClubRegistry.sol` | `0` |
| The suite doesn't need the network | disconnect, then `npm test` | still 88 passing |
| A real transaction carries the Builder Code | `curl -s https://mainnet.base.org -X POST -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":1,"method":"eth_getTransactionByHash","params":["0xf48ae3c941aaed6aad8b90645908cee2ebac0b03e9ba1e31ef9340014f2c3b7e"]}' \| grep -o 62635f64647467747170360b0080218021802180218021802180218021` | the suffix, printed back |
| …and that suffix really is our code | `node -e "const{Attribution}=require('ox/erc8021');console.log(Attribution.toDataSuffix({codes:['bc_ddtgtqp6']}))"` | the same bytes |

More, including how to check that the renderer refuses to print numbers from a
red test run, in [`evidence/README.md`](evidence/README.md).

---

## At a glance

- ✅ **Custody is impossible, not merely absent** — 0 payable functions, 0
  transfers, 0 owner. Checkable in one grep each, asserted in CI.
- ✅ **No model can cause a transaction** — three ESLint module boundaries,
  enforced on every push.
- ✅ **Seven named refusals**, each with plain-language copy and the figure that
  caused it. Unknown fails closed.
- ✅ **Traction cannot be forged** — buys are recorded only from a fetched
  receipt, with units read from `Transfer` logs.
- ✅ **Live on Base mainnet** — 2 clubs, 2 proposals, 1 counted vote and **1 receipt-verified buy**; 4 transactions attributed to the registered Builder Code `bc_ddtgtqp6`, and you can check that yourself in one `curl` (below).
- ✅ **88 hermetic TypeScript tests + 16 Foundry tests.** The suite stubs the
  market API and the chain, so it proves the same thing offline as in CI.
- ✅ **Every documented figure renders from source** — `scripts/facts.py`
  raises rather than print a stale number.
- ⚠️ **The buy executes only through a whitelisted venue, and that is not a
  choice we made.** B20 tokens revert transfers initiated by non-whitelisted
  venues: SwapRouter02, UniversalRouter and a direct-pool route all revert with
  empty data on USDC→NVDAc, while QuoterV2's simulation of the identical swap
  succeeds. So the Aerodrome fallback cannot work by design, not merely for
  want of testing. First Share's answer is the product's answer: route through
  the whitelisted venue or refuse.

### Known gaps — documented not hidden

- **One execution venue, not two.** The buy works through o1, which B20
  whitelists; the Aerodrome fallback is unreachable by design, so the degraded
  path exists on paper only. If o1 is down the gate refuses rather than routing
  elsewhere — the safe failure, but a single point of execution.
- **Two clubs, two members, one buy.** The whole loop is proven on mainnet; it
  is not yet a crowd.
- **The venue is proven; the button is not.** The buy on record was built by
  hand against o1 and is receipt-verified, but the in-app path quotes in USDC
  and has not been exercised end to end. Those are different claims and this
  repo makes only the first one.
- 2 remaining npm-audit criticals are dev-only (vitest/tinypool tooling); the
  runtime zod advisory is patched via overrides.
- The **public** build-in-public cadence was not kept. The dated in-repo log is
  genuine and was written as the work happened; it is not an audience, and the
  $6,000 community-voted award is not winnable this season. Said plainly, not
  linked.

---

## Feedback to the platform

Building this was not friction-free, and the log is in the repo rather than in a
form nobody reads: [`docs/FEEDBACK.md`](docs/FEEDBACK.md) has ten platform
findings and eight of our own defects, each with the symptom, the misreading it
invited, and the fix. The one worth a maintainer's time is **F8** — B20 restricts
which venues may initiate a transfer, three independent router routes revert
with empty data while the quoter simulates the same swap successfully, and
nothing in the docs says so. Exposing permitted venues alongside
`paused_features`, or returning a reason string on the revert, would have saved
a day and will save the next builder one.

---

## Repository layout

```
contracts/src/ClubRegistry.sol   coordination only — no funds, no owner, no proxy
contracts/test/                  16 Foundry tests
src/core/                        facts, THE gate, routes, receipts, registry ABI
                                 (lint-enforced: no model client in here)
src/committee/                   Scout → Validate → Explainer → numeric check
src/indexer/                     SQLite read model over registry events (node:sqlite)
src/lib/attribution.ts           ERC-8021 suffix build, decode and assertion
src/app/                         club pages, Inspector, create, gated buy, /stack
scripts/                         facts.py, gen-posters.py, collect-evidence.mjs
evidence/                        machine artifacts every document renders from
docs/                            architecture, evidence, design, run, deploy
```

## Roadmap

1. ~~Deploy and verify `ClubRegistry`, register the Builder Code, first
   attributed buys~~ — **done**: deployed at block 69,147,077, code
   `bc_ddtgtqp6`, first buy receipt-verified.
2. **A second member** — a second wallet joining and buying. The loop is proven
   for the founder; it generalises unchanged.
3. **Persistent indexer.** `src/indexer/db.ts` is the only module that opens a
   database; swapping `node:sqlite` for hosted Postgres is one file.
4. **o1 token rotation.** The shared bearer token ships in plugin updates; when
   o1 rotates it, update `O1_API_KEY` and the buy route follows.
5. **Recurring club cadence** — a scheduled proposal window, so a club acts
   weekly rather than once.

## Documentation map

| Document | What it covers |
| --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | **Trust zones** with the real payload on every edge, the seven-refusal gate as a decision diagram, and the three lint boundaries |
| [`SYSTEM_CARD.md`](SYSTEM_CARD.md) | **Hard boundaries** — nine guarantees with their enforcement and a one-command check each; what the models may not do; eight known limits |
| [`docs/EVIDENCE.md`](docs/EVIDENCE.md) | **Criterion → claim → command.** The 60-second tour, and an explicit list of what is *not* claimed |
| [`docs/DESIGN.md`](docs/DESIGN.md) | **The interface** — what it's made of, and the rules for extending it |
| [`docs/RUN-GUIDE.md`](docs/RUN-GUIDE.md) | **Zero to running**, zero-key path first, with the blank-key behaviour table |
| [`docs/DEPLOY-VERCEL.md`](docs/DEPLOY-VERCEL.md) | **Deploying**, and the honest constraint: the replay deploys completely, live only partly |
| [`docs/BUILD_LOG.md`](docs/BUILD_LOG.md) | **Dated trail**, including the days something was found to be wrong |
| [`docs/FEEDBACK.md`](docs/FEEDBACK.md) | **Ten platform findings and eight of our own defects**, each with what it looked like, why it was misread, and what fixed it — including F8, the venue restriction nothing documents |
| [`evidence/README.md`](evidence/README.md) | **What each artifact proves**, and five ways to verify it without us |

---

## AI disclosure

Built with AI assistance throughout; every commit is reviewed by a human.
Committee prose is model-generated and numerically verified by deterministic
code before display. The demo video narration will disclose AI assistance the
same way.

> Not investment advice. First Share refuses buys; it never recommends one.
> Coinbase tokenised stocks are not available to US persons, and First Share is
> not offered to US persons. Club membership does not change that.

## License

MIT — see [`LICENSE`](LICENSE).
