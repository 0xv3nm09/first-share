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
| `attribution.json` | The registry is live on Base mainnet and the club lifecycle has been exercised against it. Nine transaction hashes with what each one proves — and an explicit `buys_executed: 0`, because no buy has run yet |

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

## A note on provenance — the two files are not equally verifiable

`tests.json` is produced by a command in this repository: run `npm run evidence`
and you regenerate it yourself. `attribution.json` is **not**, and cannot be —
the CI runner has no chain access. It is a record of hashes read from BaseScan
by the team, and it says so in its own `provenance` block.

That difference matters, so it is stated rather than smoothed over. Nothing in
`attribution.json` should be believed because the file asserts it. Believe it
because the hash resolves: open `https://basescan.org/tx/<hash>` and check the
sender, the target and the calldata yourself. `scripts/facts.py` does enforce
one thing — that the `transactions` list and the `counts` block agree, so the
summary cannot drift from the rows it summarises.
