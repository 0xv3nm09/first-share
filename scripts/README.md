# scripts/

Two kinds of thing live here, and it is worth knowing which is which before
running anything.

---

## Maintained — part of the build

Run these; they are referenced by `package.json` and by CI.

| Script | What it does |
| --- | --- |
| `collect-evidence.mjs` | `npm run evidence` — runs the suite and writes `evidence/tests.json`. Exits non-zero on a red run, so a failing suite can never be documented as a green one |
| `facts.py` | Reads every documented figure from source — contract shape by grep, bounds from the modules that define them, counts from `evidence/`. Raises rather than print a stale number |
| `gen-posters.py` | `npm run posters` — renders both posters from `facts.py` |
| `poster_kit.py` | The poster drawing primitives |
| `shoot.mjs` | `npm run shots` — screenshots every page at 1280px and 360px, and **fails** if a page overflows horizontally or does not actually render |
| `shoot-inspector.mjs` | Screenshots the Inspector drawer, which needs a click first |
| `shoot-club0.mjs` | Screenshots the live mainnet club, which needs `REGISTRY_ADDRESS` set |

---

## The investigation — kept deliberately, not tidied away

The rest are one-off probes written while working out **why a buy would not
execute on mainnet**. They are not a library and they are not maintained; they
are the trail that produced the project's most important finding, and deleting
them would delete the evidence for it.

**What they established:** B20 tokens restrict transfers to whitelisted venues.
Three independent routes — SwapRouter02, UniversalRouter and a direct pool —
revert with *empty data* on USDC→NVDAc, while QuoterV2's simulation of the
identical swap succeeds. An empty revert from one router reads as a bad
integration; the same empty revert from three, against a quoter that says yes,
is a venue whitelist. That is why `buys_executed` is 0, and why the Aerodrome
fallback cannot work by design rather than for want of testing.

| Script | Step in the investigation |
| --- | --- |
| `find-router.mjs`, `find-router2.mjs` | Locate the real router and pool addresses on Base |
| `dump-input.mjs`, `dump-winning.mjs`, `dump-winning2.mjs` | Dump and compare the calldata of transactions that worked against ones that did not |
| `debug-swap.mjs`, `debug-swap2.mjs` | First swap attempts; where the empty reverts first appeared |
| `revert-decode.mjs`, `revert-decode2.mjs` | Attempt to decode the revert data — finding it genuinely empty is the result |
| `universal-swap.mjs`, `swap-final.mjs`, `swap-go.mjs`, `swap-pin.mjs`, `swap-resume.mjs` | The same swap through different venues and parameter shapes, each reverting the same way |
| `permit2-fix.mjs` | Re-setting the Permit2 allowance after the first expiry value proved unusable |
| `build-vote.mjs` | Builds attributed `vote` calldata by hand, used to replace a transaction stuck on a too-low gas cap |
| `execute-mainnet.mjs`, `final-attributed.mjs`, `final-resume.mjs` | The mainnet runs that produced the attributed transactions in `evidence/attribution.json` |
| `test-sync-range.mjs` | Probing how wide a `getLogs` range each RPC provider actually allows |

⚠️ **These send real transactions from a real wallet.** They read
`DEPLOYER_PRIVATE_KEY` from `.env.local`, use mainnet gas, and have no dry-run
mode. Nothing in the application calls them. Read one before running it.

The write-up of what all this produced is finding **F8** in
[`../docs/FEEDBACK.md`](../docs/FEEDBACK.md); the resulting transactions are on
[`/records`](../src/app/records/page.tsx) and in
[`../evidence/attribution.json`](../evidence/attribution.json).
