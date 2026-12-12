# Deployments

## Base Mainnet (8453) — live, 11 Dec 2026

```
ClubRegistry: 0x69920F147E4b6DAe1694fD278854B89C70500d34
deploy tx:    0x4be4e5d48b0bf9749fe4d8eeaf32f928fc512e38f5dd421004596c408e00d98f
deploy block: 69147077
sourcify:     partial verification submitted (job 23c37009-9859-41ef-bb24-144c839bc9dc)
first club:   "First Share Club" (clubId 0) — createClub tx 0x52161449…, attributed
proposal 0:   NVDAc, briefHash 0x5017160f… (keccak256 of the canonical brief)
vote 0:       counted (voteCount 1)
```

All registry transactions carry the ERC-8021 Builder Code suffix (visible at the
end of the calldata). Explorer:
[BaseScan ↗](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34)

⚠️ **Source verification is partial, not complete.** A Sourcify job was
submitted; until it resolves, do not describe the contract as "verified on
BaseScan". The source is in this repository and is ~200 lines — a reader can
compile it and compare bytecode themselves.

Machine-readable: [`base-mainnet.json`](base-mainnet.json) — the same values,
plus the exact environment variables to set.

## Configuring the app against it

```
REGISTRY_ADDRESS=0x69920F147E4b6DAe1694fD278854B89C70500d34
NEXT_PUBLIC_REGISTRY_ADDRESS=0x69920F147E4b6DAe1694fD278854B89C70500d34
DEPLOY_BLOCK=69147077
```

⚠️ Both are needed and they are **not** interchangeable.
`registryConfigFromEnv()` reads the **unprefixed** `REGISTRY_ADDRESS`, and that
is what `isDemoMode()` keys on; the `NEXT_PUBLIC_` variant is only used
client-side for the write calls. Setting the public one alone leaves the app
serving the recorded replay, with no error to tell you why.

The contract holds no funds by design: no payable function, no token transfer,
no external call, no owner and no upgrade path. Read the source rather than
taking that on trust.
