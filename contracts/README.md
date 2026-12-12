# ClubRegistry — the only contract First Share deploys

**HOLDS NO FUNDS BY DESIGN.** No payable functions, no token transfers, no external
calls, no owner, no proxy. Members hold their own assets; a club's holdings are
computed off-chain by summing member balances. Spec: `../stocksmaxxing-05-solidity-guide_1.md`.

## Status

- `forge test`: **16/16 passing** (create/join/propose/vote + revert paths + fuzz + the
  no-payable claim asserted as `test_NoPayableFunctions`)
- Solidity 0.8.28, optimizer on, `lib/forge-std` not committed (`forge install` restores it)

## Commands

```bash
forge install foundry-rs/forge-std   # restore the test library
forge test -vvv                      # run the suite
forge coverage                       # every function must be exercised
```

## Deploy to Base mainnet (G3)

```bash
export BASE_RPC_URL=https://mainnet.base.org
export DEPLOYER_PRIVATE_KEY=...      # cast wallet import first; never commit

forge script script/Deploy.s.sol --rpc-url base --broadcast --verify
```

Then in `../.env.local`:

```
REGISTRY_ADDRESS=0x...   # from the deploy output
DEPLOY_BLOCK=<block>     # the indexer starts here
```

ClubRegistry is deployed on **Base mainnet** at
`0x69920F147E4b6DAe1694fD278854B89C70500d34`, block 69147077 — that is the
deployment every figure in this repo refers to. If you are redeploying your own
copy, a Base Sepolia rehearsal first (`--rpc-url base_sepolia`) costs nothing.

## ABI sync

The app uses the typed ABI in `../src/core/registry.ts`. After ANY contract change:

```bash
forge inspect ClubRegistry abi --json
```

Diff it against the TS file — the deploy test in CI fails if the two disagree.
