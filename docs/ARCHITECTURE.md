# Architecture

How First Share actually works, with the file that implements each claim.

The whole design follows from one sentence: **the club must never be able to
hold anyone's money, and a language model must never be able to move it.** Both
are enforced by the shape of the program rather than by policy, and both are
checkable in a single command.

---

## 1. Trust zones

Four zones. The boundaries are where ownership changes, and every arrow across
one is listed with what actually crosses it.

```mermaid
flowchart LR
  subgraph Z1["Zone 1 · The member (untrusted, and in control)"]
    W["Wallet<br/>passkey via @base-org/account<br/>holds the USDC and the shares"]
    UI["Browser<br/>Next.js App Router pages"]
  end

  subgraph Z2["Zone 2 · First Share server (our code, deterministic)"]
    GATE["buyState — THE gate<br/>src/core/market-state.ts<br/>7 named refusals, fails closed"]
    ROUTE["Route builder<br/>src/core/route-builder.ts<br/>o1 primary, Aerodrome fallback"]
    ATTR["Attribution<br/>src/core/tx-builder.ts<br/>assertAttributed before signing"]
    RCPT["Receipt verifier<br/>src/core/receipt.ts<br/>re-reads the chain"]
    IDX[("Indexer read model<br/>src/indexer/db.ts<br/>node:sqlite, zero deps")]
  end

  subgraph Z3["Zone 3 · Committee (model output, prose only)"]
    SCOUT["Scout → Validate → Explainer<br/>→ numeric check<br/>src/committee/pipeline.ts"]
  end

  subgraph Z4["Zone 4 · External (read-only to us)"]
    CB["Coinbase Tokenized Stocks API<br/>api.coinbase.com/v1/tokenized-stocks<br/>no key, read-only"]
    CHAIN["Base mainnet · chain 8453<br/>B20 tokens · ClubRegistry · Chainlink NAV"]
    LLM["Vultr Serverless Inference<br/>OpenAI-compatible"]
  end

  UI -->|"HTTPS POST /api/buy-intent<br/>symbol, cents, signer, affirmation"| GATE
  GATE -->|"GET /?page_size=500, paginated"| CB
  GATE -->|"eth_call pausedFeatures()"| CHAIN
  GATE -->|"refused → 409/503 + a reason"| UI
  GATE -->|"allowed"| ROUTE
  ROUTE --> ATTR
  ATTR -->|"unsigned txs + permit2 payload"| UI
  UI -->|"member signs in their own wallet"| CHAIN
  UI -->|"POST /api/buy-complete, tx hash"| RCPT
  RCPT -->|"eth_getTransactionReceipt"| CHAIN
  RCPT --> IDX
  SCOUT -.->|"prose only — never a tx parameter"| IDX
  SCOUT -->|"chat/completions"| LLM
  GATE -.->|"fact set, code-owned"| SCOUT

  classDef ext fill:#f5f5f5,stroke:#999,stroke-dasharray:4 3
  class CB,CHAIN,LLM ext
```

**What crosses which boundary, and what cannot.**

| Edge | Carries | Never carries |
| --- | --- | --- |
| Zone 1 → Zone 2 | A buy intent: symbol, amount in cents, signer address, eligibility affirmation | Private keys, seed phrases — the server never sees one |
| Zone 2 → Zone 1 | Unsigned transactions and a Permit2 payload, already attributed | Anything the member did not ask for; a refused state has no code path here |
| Zone 2 → Zone 4 | Read-only market queries and `eth_call` | Nothing that spends — the server holds no key and signs nothing |
| Zone 3 → anywhere | Prose, and its keccak256 hash | A number, an address, an amount or any transaction parameter |

Zone 3 is drawn as a side-car on purpose. It is the only zone containing a
model, and the only arrows leaving it carry text.

---

## 2. The custody guarantee is structural

`contracts/src/ClubRegistry.sol` coordinates clubs. It does not and cannot hold
value:

| Property | Count | Check |
| --- | --- | --- |
| `payable` functions | **0** | `grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol` |
| Token transfers / external calls / `delegatecall` | **0** | `grep -cE '\.call\{\|\.transfer\(\|\.send\(\|delegatecall' contracts/src/ClubRegistry.sol` |
| Owner, admin role or upgrade path | **0** | read it — there is no `owner`, no proxy, no initializer |

A club's holdings are therefore not a balance anyone keeps. They are computed:
the sum of each member's own on-chain balance, scaled by the B20 `multiplier`,
read fresh (`src/core/club-view.ts`). There is nothing to drain, nothing to
rug, and nothing that needs trusting — including us.

This is also why the project is not eligible for most of the partner prize pool
(see [`../competition/prizes.md`](../competition/prizes.md)). The architecture
was chosen first and the consequence accepted.

---

## 3. One gate, seven refusals, failing closed

Every buy passes exactly one gate. There is no second, weaker copy of these
checks anywhere — an earlier version had three, and a review replaced them with
this (`src/core/market-state.ts`, `buyState`).

```mermaid
flowchart TD
  A["POST /api/buy-intent"] --> B{"affirmed<br/>eligibility?"}
  B -->|no| R1["403 INELIGIBLE<br/>nothing below this runs"]
  B -->|yes| C{"market<br/>readable?"}
  C -->|"fetch threw / bad status<br/>/ bad envelope"| R2["503 MARKET_DATA_UNAVAILABLE"]
  C -->|yes| D{"pausedFeatures()"}
  D -->|"true"| R3["409 PAUSED"]
  D -->|"null — RPC failed"| R4["409 PAUSE_UNKNOWN<br/>unknown is not safe"]
  D -->|"false"| E{"official NAV<br/>feed exists?"}
  E -->|no| R5["409 NO_REFERENCE_PRICE"]
  E -->|yes| F{"feed age<br/>≤ 26 h?"}
  F -->|no| R6["409 STALE_FEED<br/>+ the age that caused it"]
  F -->|yes| G{"route and<br/>liquidity?"}
  G -->|no| R7["409 NO_LIQUIDITY<br/>503 ROUTE_UNCONFIGURED"]
  G -->|yes| H["attribute → assert → return unsigned tx"]

  classDef refuse fill:#fdf5e6,stroke:#b8860b
  class R1,R2,R3,R4,R5,R6,R7 refuse
```

Three properties worth naming, because each is a decision rather than an
accident:

**Order is the security property.** Eligibility is first, so an unaffirmed
caller is refused before a single upstream call is made — no request leaves the
building for a person who is not allowed to transact.

**Unknown fails closed.** The pause read is tri-state. `true` refuses; `false`
proceeds; `null` — meaning the RPC call failed and we do not know — refuses as
`PAUSE_UNKNOWN`. The naive boolean would have converted every transient RPC
failure into "not paused", which is the wrong direction to be wrong in.

**A refusal is a sentence, not a code.** Each of the seven maps to plain
language in `src/app/_components/club-view-card.tsx`, with the figure that
caused it: not "STALE_FEED" but "the last official price is 38 hours old;
buying reopens Monday."

---

## 4. Code owns the facts; the model owns the language

The committee (`src/committee/pipeline.ts`) runs
**Scout → Validate → Explainer → numeric check**:

1. **Scout** shortlists from a `FactSet` that *code* built from the
   deterministic market state. The model never fetches anything.
2. **Validate** drops any ticker that is not in the real token universe, so a
   hallucinated symbol cannot reach a user.
3. **Explainer** writes a short brief in plain language.
4. **The numeric check** (`unknownNumbersIn`) re-reads every number in that
   prose and rejects any figure that was not in the fact set. One regeneration
   is allowed; a second failure falls back to a deterministic template.
5. Any failure anywhere degrades to the template brief. The product never shows
   an error where a brief should be.

The brief's keccak256 becomes `briefHash`, fixed on-chain at proposal time. The
words cannot be rewritten afterwards while the commitment still matches, and
because the product ships one language there is no second rendering that could
disagree with what was committed.

**And the boundary is a lint rule, not a convention** (`eslint.config.mjs`):

| Module | May not import | Why |
| --- | --- | --- |
| `src/core/**` | `openai`, `@/lib/model-client`, `@/committee/*` | Core owns the facts; it must not be able to ask a model anything |
| `src/committee/**` | `viem`, `wagmi`, `@base-org/account`, `@/core/tx-builder`, `@/core/route-builder` | **No code path may lead from a model to a transaction** |
| `src/app/api/**` | `openai`, `@/lib/model-client` | Route handlers compose code-owned facts only |

`npx eslint .` fails the build if any of those boundaries is crossed. This is
the structural answer to the prompt-injection class of failure: the attacker's
best case is making the model write misleading prose, which is then checked
against the fact set — because the module that could sign a transaction cannot
import the module that talks to a model.

---

## 5. Traction cannot be forged

`POST /api/buy-complete` does not believe its caller. Given a transaction hash
it fetches the receipt and verifies that the sender is the member, takes the
units from the `Transfer` logs rather than the request body, and recomputes the
share-equivalent server-side with the current multiplier
(`src/core/receipt.ts`). An earlier version wrote client-supplied amounts,
which was an open traction-forging endpoint; the review that caught it is in
[`FEEDBACK.md`](FEEDBACK.md).

The indexer (`src/indexer/db.ts`) is a read model over registry **events**, not
over contract storage, built on `node:sqlite` with no dependencies.

---

## 6. Attribution, asserted

Every outbound transaction carries the ERC-8021 Builder Code suffix, and
`assertAttributed` verifies it **decodes back to our code** before anything is
signed — matching on decoded codes rather than raw bytes, since a wallet may
append its own alongside ours. A transaction that would leave unattributed
throws instead of being sent.

⚠️ wagmi's `createConfig`-level `dataSuffix` is **not** applied to
connector-client transactions, so it is passed per call in
`src/app/create/page.tsx` and `src/app/_components/club-actions.tsx`.

---

## 7. Layout

```
contracts/src/ClubRegistry.sol   coordination only — no funds, no owner, no proxy
src/core/                        facts, the gate, routes, receipts, registry ABI
                                 (lint-enforced: no model client in here)
src/committee/                   Scout → Validate → Explainer → numeric check
src/indexer/                     SQLite read model over registry events
src/lib/attribution.ts           ERC-8021 suffix build + decode
src/app/                         club pages, Inspector, create, buy, /stack
scripts/                         facts.py, gen-posters.py, collect-evidence.mjs
evidence/                        machine artifacts every document renders from
```

---

## 8. What is not built

Stated here rather than discovered by a reader:

- **No buy has executed.** B20 tokens restrict transfers to whitelisted
  venues: three independent router routes revert with empty data on
  USDC→NVDAc while QuoterV2 simulates the same swap successfully. The ABI is
  correct against the real `IRouter.sol` — `Route{from,to,stable,factory}`
  structs, not the parallel arrays a first guess produces — but the fallback
  cannot work by design. `/stack` says so on the page.
- **No buy has executed yet.** The registry is live at `0x69920F147E4b6DAe1694fD278854B89C70500d34` and the club
  lifecycle — create, propose, vote — has run on mainnet, but the buy path is
  only approved and allowanced so far.
- **The committee needs a Vultr key.** Without one it degrades to the
  deterministic template brief, which is a real path with its own tests — not a
  stub.
