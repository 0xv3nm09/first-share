# First Share

**Shareholder clubs for people who were never allowed to be shareholders.**

A club — a city, a workplace, a group of friends — collectively accumulates **real tokenized
stocks on Base mainnet**. Members contribute from **$1 in USDC**, propose and vote on the next
buy, and each member executes from **their own wallet into their own wallet**. First Share never
holds anyone's money: a club's holdings are the verifiable, multiplier-true sum of its members'
onchain balances.

Base **Stocks Maxxing Season** entry · Meme and Community Economies track · Deadline 12 Dec 2026.

- **App:** _live URL lands here after deploy (runbook step 3) — every page also runs from a
  local `npm run start` with zero keys_
- **Demo video (2 min):** _lands here_
- **Build log (dated):** [`docs/BUILD_LOG.md`](docs/BUILD_LOG.md)
- **Contract addresses:** [`contracts/deployments/`](contracts/deployments)
- **Test harness:** `npm test` (80 TypeScript) · `cd contracts && forge test` (16 Solidity)

## Try it in two minutes

**Judges:** everything below works without a wallet, account or install. To see both faces of the
product in 30 seconds: open the [demo club](/club/demo-dollar-club) — tap **⌃** on NVDAc to see
where its number comes from, then scroll to the disabled buy panel to watch the gate refuse in
writing (`STALE_FEED`, the replay was captured on a Sunday). After the registry deploy, the same
panel flips to a real $1 buy.

**With no wallet and no keys** (the demo replay — real mainnet data captured Sun 22 Nov 09:00 UTC,
and the page says so):

1. Open the club page (`/club/demo-dollar-club`). Holdings render with live-computed ages,
   verdict pills, and a **verify on BaseScan ↗** link on every token.
2. Tap **⌃** on any holding → the **Inspector**: *Calls* (the exact RPC and API calls that
   produced the number), *Derivation* (units × multiplier ÷ 10^decimals, step by step),
   *Proof* (token contract, Chainlink feed, freshness bound).
3. Scroll to the buy panel. It is **disabled with a written reason** — the replay was captured on
   a Sunday, so the gate refuses with `STALE_FEED` and says when buying reopens. Refusing in
   writing is the feature, not a bug.
4. Open `/stack` — every layer's live status: what's configured, what's degraded, and why.

**With a wallet** (after the registry deploy): Start a club → Join → Propose (commits the brief's
keccak256 hash on-chain) → Vote → Buy $1 of a NAV-fed stock. Every action is one
Builder-Code-attributed transaction and lands in **your** wallet.

> Not investment advice. Coinbase tokenized stocks are not available to US persons and First
> Share is not offered to US persons. Tokenized stocks are securities issued under Coinbase
> Onchain SPV Ltd (ADGM); club membership does not change that.

## The rules, and what each one stops

| Rule (enforced by the deterministic core) | What it stops |
| --- | --- |
| **One gate.** Every buy goes through `buyState`: eligibility → pause → freshness → liquidity, in that order. A refused state has no code path to a transaction. | The UI, or a model, or a stale fact talking the app into a bad buy. |
| **Tri-state pause, fail closed.** `pausedFeatures()` is read from the token contract (`paused()` reverts on B20 — we checked). `true` → refused, `null` (RPC error) → refused as `PAUSE_UNKNOWN`. | A transient RPC failure silently converting a possibly-paused token into a buyable one. |
| **Official pricing only.** A token without a Chainlink NAV feed is refused as `NO_REFERENCE_PRICE`; a feed older than 26 h is `STALE_FEED`. Today 13 named stocks pass; the rest are refused with the reason stated. | Buying on vibes, and weekend explanations about tokens that never had a price at all. |
| **Chain-verified receipts.** A claimed buy is recorded only after fetching the receipt: sender must be the member, units come from the `Transfer` logs, share-equivalent is recomputed server-side with the current multiplier. | Anyone curling fake buys into the club ledger — and us shipping an open traction-forging endpoint. |
| **Real brief commitments.** `briefHash` = keccak256 of the English canonical brief; a proposal fixes it on-chain at proposal time. | Rewriting the committee's words after the fact while the commitment still matches. |
| **No model → transaction path.** ESLint-enforced module boundaries: `core/**` and `app/api/**` cannot import the model client; `committee/**` cannot import viem/wagmi/route-builder. Models write prose; code writes transactions. | Prompt injection ever causing a transfer — the failure that drained an agent wallet of ~$150k in May 2026. |
| **Attribution asserted, not hoped.** Every outbound transaction passes `assertAttributed` — the ERC-8021 Builder Code suffix is appended and verified before anything is signed. | A transaction that happened but scored zero traction. |
| **Bounded slippage.** Default 100 bps, hard cap 300, values below 10 bps rejected visibly. | A bad fill or a sandwich winning because nobody set a bound. |

## What happened in practice

Real outcomes from this build, each found by running against reality:

- **`paused()` reverts on B20.** The fail-closed gate was silently refusing all 415 tokens
  because the standard OZ `paused()` view doesn't exist on these contracts — the real surface is
  `pausedFeatures()`. Found by probing mainnet, not by tests.
- **The demo replay aged against the wall clock.** On Wednesday 25 Nov, with the market open,
  the landing page claimed "the market is closed for the weekend, 113 hours old". Replays now
  render as of their capture moment (`replayAt`), pinned by a test.
- **The weekend refusal is real.** On Sunday 22 Nov the gate refused NVDAc with
  `STALE_FEED, navAgeHours 38` — the Friday close held past the 26 h bound, exactly the
  behaviour the spec demanded, verified live.
- **Invented figures get caught.** The committee's numeric-consistency check rejects any brief
  containing a number not in the fact set (one regeneration, then a deterministic template).

## How it works

**Code owns the facts; models own the language.** A three-model committee (Vultr inference)
scouts candidates from the deterministic market state, is validated against the token universe
(hallucinated tickers are dropped), writes a plain-language brief whose every number is checked
against the facts, and localises it. Its output is prose and only prose — hashed into the
proposal commitment, never parsed into a transaction parameter.

- `src/core/` — market state, gate, route builders, receipts, registry ABI (no model client, lint-enforced)
- `src/committee/` — Scout → Validate → Explainer → numeric check → Localiser
- `src/indexer/` — SQLite read model over ClubRegistry events (`node:sqlite`, zero deps)
- `contracts/` — `ClubRegistry.sol`: holds no funds by design; no payable functions, no owner, no proxy
- `src/app/` — club pages, Inspector, create flow, gated buy flow, `/stack` system-state page

## Run locally

```bash
npm install
cp .env.example .env.local   # every key optional — the app degrades honestly without them
npm run start                # production build on :3000 (npm run dev for dev)
npm test                     # 80 vitest tests
cd contracts && forge test   # 16 Foundry tests
```

## Honest status

- **`ClubRegistry` is deployed on Base mainnet: [`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34)** (deploy tx `0x4be4e5d4…`, block 69147077). First real club, proposal (brief-hash commitment) and vote are live and Builder-Code-attributed.
- **The first $1 buy is routed through whitelisted venues (o1) by design.** Discovered while executing the first buy: B20 tokens revert transfers initiated by non-whitelisted venues — SwapRouter02, UniversalRouter and a direct-pool route all revert with empty data on USDC→NVDAc, while QuoterV2's internal simulation of the identical swap succeeds. In other words, the onchain venue restriction is real and visible, and First Share's answer is the product's answer: route through the whitelisted venue (G1) or refuse. The contract address + app URL land in `contracts/deployments/`.
- The Aerodrome fallback route is ABI-correct (checked against `IRouter.sol`) but **unproven
  against live liquidity** — the `/stack` page carries the caveat.
- 2 remaining npm-audit criticals are dev-only (vitest/tinypool tooling); the runtime zod
  advisory is patched via overrides.

## AI disclosure

Built with AI assistance (ZCode) throughout; every commit is reviewed by a human. Committee prose
is model-generated and numerically verified by deterministic code before display. The demo video
narration, once published, will disclose AI assistance the same way.

## License

MIT.
