# Deployments

Contract addresses land here the moment they exist (runbook step 2). Format:

```
network: Base Mainnet (8453)
ClubRegistry: 0x…
deployed: YYYY-MM-DD
deploy block: <block>
verified: https://basescan.org/address/0x…#code
```

Before that: the contract is fully specified and tested in this repo
(`forge test` — 16 tests, 97 % function coverage) and deploys with one command
(`forge script script/Deploy.s.sol --rpc-url base --broadcast --verify`).
