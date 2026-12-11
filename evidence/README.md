# evidence/

Machine artifacts. Every figure in the posters, the README and `docs/` is
rendered from a file in this directory — none is typed by hand.

**Regenerate everything:**

```bash
npm run evidence     # runs the suite, writes tests.json
npm run posters      # re-renders both posters from tests.json + source
```

## What each file proves

| File | What it proves |
| --- | --- |
| `tests.json` | The TypeScript suite was executed in full at `generated_at`, with that outcome. Carries per-file pass/fail counts, the command, the Node version and the duration |

## How to verify independently

Operations a sceptic performs without our help.

**1. Re-run the suite and compare.** `npm run evidence` overwrites `tests.json`.
If the counts differ from the committed file, the committed file was stale —
and the render would have caught it, because `scripts/facts.py` raises when
`all_ok` is false rather than printing the number anyway.

**2. Check the figures against source, not against us.** `python3 scripts/facts.py`
prints every poster number next to where it was read from. Each one is a grep or
a constant you can check yourself:

```bash
grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol   # payable_fns
grep -n 'STALENESS_BOUND_MS' src/core/market-state.ts              # staleness_hours
grep -n 'SLIPPAGE_.*_BPS'     src/core/route-builder.ts            # slippage bounds
grep -c 'function test'       contracts/test/ClubRegistry.t.sol    # sol_tests
```

**3. Confirm the suite is hermetic.** Disconnect from the network and run
`npm test`. It still passes, because the market API and the on-chain pause read
are stubbed. A suite whose result depends on the network is not evidence of
anything — that is finding D7 in [`../docs/FEEDBACK.md`](../docs/FEEDBACK.md).

**4. Check the render refuses bad input.** Edit `tests.json` to set
`"all_ok": false` and run `npm run posters`. It exits with
`the recorded test run was not green` and renders nothing. Then restore it with
`npm run evidence`.

## Not here yet

`attribution.json` — every transaction hash with its decoded Builder Code
suffix — lands once the registry is deployed and the first buys are made. Until
then the traction row in [`../docs/EVIDENCE.md`](../docs/EVIDENCE.md) reads
zero, which is the honest number.
