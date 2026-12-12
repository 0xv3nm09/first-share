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

**1. Check the builder code is really in the calldata.** The attribution claim
is the one the traction criterion rests on, so it is checkable without trusting
anything here. The suffix is not a hash — the code sits in the calldata as
ASCII. Derive it yourself and look for it on chain:

```bash
node -e "const{Attribution}=require('ox/erc8021');console.log(Attribution.toDataSuffix({codes:['bc_ddtgtqp6']}))"
# -> 0x62635f64647467747170360b0080218021802180218021802180218021

curl -s https://mainnet.base.org -X POST -H 'content-type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_getTransactionByHash","params":["0xf48ae3c941aaed6aad8b90645908cee2ebac0b03e9ba1e31ef9340014f2c3b7e"]}' \
  | grep -o 62635f64647467747170360b0080218021802180218021802180218021
```

The bytes printing back means that transaction carries the code. Nothing
printing means either it does not — in which case the claim is wrong — or the
public node rate-limited the request, so check the BaseScan link before
concluding. The same page renders this on `/records`, decomposed byte by byte,
and `src/core/attribution-proof.test.ts` asserts the decomposition round-trips
back through `Attribution.fromData` so the diagram cannot drift from what the
app sends. The nine pre-registration transactions carry a placeholder code and
print nothing against this suffix, which is why they are listed apart.

**2. Re-run the suite and compare.** `npm run evidence` overwrites `tests.json`.
If the counts differ from the committed file, the committed file was stale —
and the render would have caught it, because `scripts/facts.py` raises when
`all_ok` is false rather than printing the number anyway.

**3. Check the figures against source, not against us.** `python3 scripts/facts.py`
prints every poster number next to where it was read from. Each one is a grep or
a constant you can check yourself:

```bash
grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol   # payable_fns
grep -n 'STALENESS_BOUND_MS' src/core/market-state.ts              # staleness_hours
grep -n 'SLIPPAGE_.*_BPS'     src/core/route-builder.ts            # slippage bounds
grep -c 'function test'       contracts/test/ClubRegistry.t.sol    # sol_tests
```

**4. Confirm the suite is hermetic.** Disconnect from the network and run
`npm test`. It still passes, because the market API and the on-chain pause read
are stubbed. A suite whose result depends on the network is not evidence of
anything — that is finding D7 in [`../docs/FEEDBACK.md`](../docs/FEEDBACK.md).

**5. Check the render refuses bad input.** Edit `tests.json` to set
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
