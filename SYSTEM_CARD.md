# System card — First Share

What this system is, what it is allowed to do, what it is structurally unable to
do, and where it is weak. Written to be read by someone deciding whether to
trust it with a dollar.

**Version:** v1.0 (submission) · Base "Stocks Maxxing Season"
**Chain:** Base mainnet (8453) · **Assets:** Coinbase B20 tokenised stocks, USDC
**Deployed:** `ClubRegistry` [`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34), block 69147077

---

## 1. What it is

A coordination layer for groups buying tokenised stocks together. A club is
created, members join, someone proposes a stock, members vote, and each member
who wants in executes **their own** buy from **their own** wallet. The club's
"holdings" are not a balance anyone holds — they are computed by summing the
members' own on-chain balances.

It is not a fund, a pool, a vault, a broker or a custodian, and it does not give
advice.

---

## 2. Hard boundaries — enforced by code, not by prompt

Each row is a guarantee made by the shape of the program. The check next to it
is the whole proof.

| Boundary | How it is enforced | Check |
| --- | --- | --- |
| **The system never holds member funds** | `ClubRegistry.sol` has no `payable` function, no token transfer, no external call and no `delegatecall` | `grep -cE '^\s*function .*payable' contracts/src/ClubRegistry.sol` → `0` |
| **No one can seize or upgrade it** | No owner, no admin role, no proxy, no initializer. To change behaviour you deploy a different contract | read the contract — it is short |
| **The server never signs anything** | It returns *unsigned* transactions; the member's wallet signs. The server holds no key | `src/core/route-builder.ts`, `src/core/tx-builder.ts` |
| **No language model can cause a transaction** | ESLint `no-restricted-imports`: `committee/**` cannot import viem, wagmi, `@base-org/account`, the tx builder or the route builder; `core/**` and `app/api/**` cannot import the model client | `npx eslint .` |
| **No model-written number reaches a user unchecked** | `unknownNumbersIn` re-reads every figure in model prose against the code-built fact set; a figure that was not given is rejected | `npm test -- pipeline` |
| **A refused buy cannot become a transaction** | One gate (`buyState`); refusal returns before the route builder is ever called | `npm test -- buy-intent` |
| **Unknown is treated as unsafe** | Tri-state pause: `true` refuses, `null` (RPC failed) refuses as `PAUSE_UNKNOWN` | `src/core/pause.ts` |
| **Traction cannot be forged** | A claimed buy is recorded only after fetching the receipt: sender must match the member, units come from `Transfer` logs, share-equivalent recomputed server-side | `src/core/receipt.ts` |
| **No transaction leaves unattributed** | `assertAttributed` decodes the ERC-8021 suffix and verifies our code is present; it throws rather than send | `npm test -- attribution` |

**The threat this is shaped against.** In May 2026 an agent wallet was drained
for roughly $150,000 by prompt injection. The lesson taken here is not "write a
better system prompt" — a prompt telling a model to confirm first is not an
access boundary. The lesson is that the module which can sign must not be able
to import the module which can be talked to. That is a lint rule, and it fails
the build.

---

## 3. What the models do

Two roles, both writing prose and neither deciding anything.

| Role | Job | May not |
| --- | --- | --- |
| **Scout** | Shortlist candidates from a fact set that code built | Fetch anything; invent a ticker (validated against the real universe and dropped if absent) |
| **Explainer** | Write a short brief for someone who has never owned a share | Introduce a number not in the fact set |

Every failure path degrades to a deterministic template brief. The product never
shows an error where a brief should be, and never shows unverified prose.

The product ships a single language, so there is exactly one canonical brief and
its keccak256 is the on-chain commitment: the wording cannot be changed after a
proposal while the commitment still matches, and no second rendering exists that
could disagree with it.

---

## 4. Known limitations

Stated here so that nobody has to find them.

- **One execution venue.** B20 restricts which venues may initiate a transfer.
  SwapRouter02, UniversalRouter and a direct pool all revert with empty data on
  USDC→NVDAc while QuoterV2 simulates the identical swap successfully; o1
  succeeds, and the first buy went through it. The Aerodrome fallback is
  unreachable by design, so if o1 is down the gate refuses rather than routing
  elsewhere — safe, but a single point of execution.
- **Live, but small.** The registry is deployed and verified at
  [`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34) with 2 clubs and 2 members. The whole loop is proven on mainnet, buy
  included: tx [`0xf48ae3c9…`](https://basescan.org/tx/0xf48ae3c941aaed6aad8b90645908cee2ebac0b03e9ba1e31ef9340014f2c3b7e)
  in block 69,526,868 moved 0.00677517 NVDAc into a member's own wallet and was
  receipt-verified into the ledger. What it lacks is members, not machinery.
- **Only NAV-fed stocks are buyable.** Of the tokenised universe, a minority
  have an official Chainlink NAV feed; the rest are refused
  `NO_REFERENCE_PRICE`. This is deliberate — the alternative is pricing on a
  venue quote — but it means most of the ticker list is not purchasable.
- **Weekend refusal is real and will look like a bug.** The US market closes;
  the feed holds its last close; past 26 hours the gate refuses `STALE_FEED`. A
  judge opening the replay on a Sunday sees a disabled buy panel. That is the
  product working.
- **Voting is one member, one vote**, with no weighting by contribution and no
  quorum. Simple and attack-visible rather than clever.
- **The indexer is a single-process SQLite read model.** Fine for a club; not a
  highly available service.
- **Not available to US persons.** B20 tokenised stocks are Reg S instruments
  issued by Coinbase Onchain SPV Ltd (ADGM). Eligibility is the first gate.
- **This is not investment advice.** The system refuses buys; it never
  recommends one. The committee explains what a stock is, not whether to own it.

---

## 5. Data

The server stores: club metadata and membership from on-chain events, proposal
and vote records, and verified buy records. It does **not** store private keys,
seed phrases, personal identity data, or any balance it controls. Everything in
the read model is derived from public chain state and can be rebuilt by
re-indexing from `DEPLOY_BLOCK`.

---

## 6. If something goes wrong

There is no admin key, so there is no privileged intervention — by design. A
member's assets are in their own wallet and are unaffected by anything that
happens to this application, including it disappearing entirely. A bad
`ClubRegistry` would be replaced by deploying a new one; the old one holds
nothing to be rescued.
