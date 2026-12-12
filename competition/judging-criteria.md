# Judging criteria — and what First Share does for each

**Event:** Base "Stocks Maxxing Season" · <https://www.base.org/stocksmaxxing>
**Submission closes:** 12 December 2026, 23:59 UTC.

---

## 1. The weights, and how much to trust them

| Criterion | Weight | What it rewards |
| --- | --- | --- |
| **Traction** | **50%** | Real usage, verified onchain |
| **Product** | **25%** | Utility, creativity, execution |
| **Build in public** | **25%** | Dated progress posts and community growth |

> **Read this before relying on the numbers.** These weights are **not published
> on any official page we could find** — not on the event page (checked by
> expanding every track card and FAQ), not in the Official Rules, and not in the
> September Request for Builders. The Official Rules say judges score against
> "the criteria included on the Quest Page, **weighted equally unless the Quest
> Page sets different weights**". The FAQ confirms only the money: a $50,000
> Base-track pool, ~$48,000 partner pools, and a separate $6,000
> build-in-public award decided by **community vote**.
>
> So 50/25/25 is a **working assumption**, carried over from earlier research
> and checked live on 22 November 2026. It is recorded here as an assumption on
> purpose. It happens to be cheap insurance either way: if the weights are
> equal, traction is still a third of the score, and a traction-first plan loses
> nothing.

**The consequence that shaped the whole project.** Under either reading, this is
not a demo competition. It is a growth competition with a build attached, and a
read-only product cannot score the largest component at all. Every unit of use
in First Share is an onchain action — create, join, propose, vote, buy — and the
actions that recur (vote, buy) recur by design rather than once per user.

---

## 2. Traction — 50%

**What the criterion asks:** real usage, verified onchain.

**How First Share is built for it**

Attribution is the measurement surface, so it is asserted rather than hoped for.
Every outbound transaction passes `assertAttributed` before anything is signed:
the ERC-8021 Builder Code suffix is appended and then verified to decode back to
our code. A transaction that would leave unattributed throws instead of being
sent, because an unattributed transaction scores zero no matter how real it was.

| Where | What |
| --- | --- |
| `src/lib/attribution.ts` | Builds and decodes the suffix via `ox/erc8021`; matches on **decoded codes**, never on raw bytes, because a wallet may append its own code alongside ours |
| `src/core/tx-builder.ts` | `attributeTransactions` + `assertAttributed` — the assertion that makes it a guarantee |
| `src/indexer/db.ts` | SQLite read model over registry events: clubs, members, proposals, votes, buys |

**Why the architecture multiplies transactions rather than pooling them.** A
pooled-treasury design produces *one* buy for a club of thirty. First Share is
non-custodial, so the same thirty people produce thirty joins, thirty votes and
thirty buys — each from its own wallet, each separately attributable, and each a
real person doing a real thing rather than a number we control.

**Honest status.** The registry is live at
[`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34)
and in use: 2 clubs, 2 proposals, 1 counted vote. Three of those transactions
carry the registered Builder Code `bc_ddtgtqp6` and therefore count; nine
earlier ones were sent before registration and carry a placeholder code that
does not exist, so they do not — attribution cannot be applied retroactively,
and the two batches are recorded separately in
[`../evidence/attribution.json`](../evidence/attribution.json) rather than
summed into a flattering total. **No buy has executed:** B20 restricts
transfers to whitelisted venues, so the swap routes revert.

> **Not a route we will take:** the rules make manipulating traction metrics an
> explicit disqualification ground, and a judge weighs 300 transactions from 40
> real wallets above 30,000 from three wallets we control. Testnet is permitted
> and "won't be judged less favorably" — that removes cost friction; it does not
> make manufactured volume into traction.

---

## 3. Product — 25%

**What the criterion asks:** utility, creativity, execution.

**The claim, in one line:** code decides and the model only ever explains — and
that boundary is enforced by the shape of the program, not by a prompt.

| Property | Enforced by | Check it |
| --- | --- | --- |
| No model output can become a transaction parameter | ESLint module boundaries: `core/**` and `app/api/**` cannot import the model client; `committee/**` cannot import viem/wagmi/route-builder | `npx eslint .` |
| The club cannot hold money | `ClubRegistry.sol` has **0** payable functions, **0** token transfers or external calls, **0** owner or upgrade path | `grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol` |
| Every refusal is stated, never silent | One gate (`buyState`) with seven named refusals, each with plain-language copy | `npm test` |
| Unknown fails closed | Tri-state pause: `true` → refused, `null` (RPC failed) → refused as `PAUSE_UNKNOWN` | `src/core/pause.ts` |
| No forged traction | Buys are recorded only after fetching the receipt: sender must be the member, units come from `Transfer` logs, share-equivalent recomputed server-side | `src/core/receipt.ts` |

**On creativity.** The creative move is not a new financial primitive; it is
refusing in writing. Most products in this space fail silently or explain a
failure with the nearest plausible story. First Share names which of seven
conditions stopped the buy, in a sentence a person can act on — and the one that
is hardest to get right, `PAUSE_UNKNOWN`, exists because an RPC failure must not
be allowed to read as "safe".

See [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and
[`../docs/EVIDENCE.md`](../docs/EVIDENCE.md).

---

## 4. Build in public — 25%

**What the criterion asks:** dated progress posts and community growth.
Note that the separate $6,000 award here is decided by **community vote**, not
by the panel.

**Honest status, stated plainly because the alternative is worse.** This is the
project's weakest criterion and it cannot be repaired at the end. The in-repo
dated trail is real — [`../docs/BUILD_LOG.md`](../docs/BUILD_LOG.md), written as
the work happened, alongside a commit history whose messages carry the same
dates and findings. The *public* posting cadence was not kept, and a burst of
posts on the final day would read as exactly what it is. There is no audience
assembled to vote, so the community-voted award is not winnable this season.

What the log does carry, which a padded one would not: the days where something
was found to be wrong. `paused()` reverting on B20 and silently blocking every
token. The demo replay ageing against the wall clock and telling a Wednesday
visitor the market was closed for the weekend. The day a review established that
the code had never touched a blockchain.

---

## 5. Self-assessment

Graded against the weights above, honestly rather than hopefully.

| Criterion | Weight | Self-grade | Why |
| --- | --- | --- | --- |
| Traction | 50% | **Live, but small** | Registry deployed and in use: 2 clubs, 2 proposals, 1 counted vote, 3 transactions attributed to `bc_ddtgtqp6`. **0 buys** — B20 venue-restricts transfers. 9 earlier transactions carry a placeholder code and do not count |
| Product | 25% | **Strong** | The guarantees are structural and checkable in one command each; 82 hermetic TypeScript tests + 16 Foundry tests |
| Build in public | 25% | **Weak** | Dated in-repo log is genuine; public cadence was not kept and cannot be backdated |

**The single highest-value action remaining** is members. The contract is
deployed, attribution is registered and exercised, and the evidence renders
itself from the artifacts. What the traction criterion rewards next is other
people — a club with real members doing real joins and votes — not another
transaction from the deployer's own wallet.
