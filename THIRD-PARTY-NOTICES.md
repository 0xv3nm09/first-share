# Third-party notices

First Share is MIT licensed (see [`LICENSE`](LICENSE)). It is built on the
packages below, each under its own licence. Nothing here is vendored or
modified: every one is an unmodified published package resolved by npm, and the
authoritative licence text ships inside each package under `node_modules/`.

Regenerate this table after any dependency change:

```bash
node -e "const d=require('./package.json');\
const n=[...Object.keys(d.dependencies||{}),...Object.keys(d.devDependencies||{})].sort();\
console.log(n.map(x=>{const p=require('./node_modules/'+x+'/package.json');\
return '| \`'+x+'\` | '+p.version+' | '+(typeof p.license==='string'?p.license:(p.license||{}).type)+' |';}).join('\n'))"
```

## Runtime and build dependencies

| Package | Version | Licence |
| --- | --- | --- |
| `@base-org/account` | 2.6.0 | Apache-2.0 |
| `@tanstack/react-query` | 5.108.2 | MIT |
| `@types/node` | 24.19.2 | MIT |
| `@types/react` | 19.3.0 | MIT |
| `@types/react-dom` | 19.3.0 | MIT |
| `@x402/core` | 2.32.0 | Apache-2.0 |
| `@x402/evm` | 2.32.0 | Apache-2.0 |
| `@x402/extensions` | 2.32.0 | Apache-2.0 |
| `@x402/svm` | 2.32.0 | Apache-2.0 |
| `eslint` | 9.39.5 | MIT |
| `eslint-config-next` | 16.4.6 | MIT |
| `next` | 16.4.6 | MIT |
| `ox` | 1.8.19 | MIT |
| `playwright-core` | 1.65.1 | Apache-2.0 |
| `react` | 19.3.0 | MIT |
| `react-dom` | 19.3.0 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `viem` | 2.58.4 | MIT |
| `vitest` | 3.2.7 | MIT |
| `wagmi` | 3.7.11 | MIT |

The Apache-2.0 packages above require attribution, which this file provides;
their NOTICE files, where present, ship in the packages themselves.

## Solidity

`contracts/` depends on **forge-std** (MIT, Foundry) for tests only. It is
fetched by `make setup` and is not vendored into this repository.
`ClubRegistry.sol` has no production dependencies — it imports nothing.

## Data and services

Used at runtime, not redistributed. Neither is bundled, and no credential for
either appears in this repository.

| Source | Role | Terms |
| --- | --- | --- |
| Coinbase Tokenized Stocks API (`api.coinbase.com/v1/tokenized-stocks`) | The token universe, multipliers, NAV reference values | Coinbase's own terms; read-only and unauthenticated |
| Base mainnet RPC | `eth_call` for pause state, transaction receipts | Public endpoint |
| Vultr Serverless Inference | Committee prose, optional — absent, the deterministic template is used | Vultr's terms |
| o1 Exchange API | Primary execution route, optional | o1's terms |

B20 tokenised stocks are issued by Coinbase Onchain SPV Ltd (ADGM) as Reg S
instruments and are not available to US persons. First Share neither issues nor
custodies them.

## Fonts

The posters are rendered with DM Sans and a monospace fallback through system
font resolution. No font file is redistributed in this repository.
