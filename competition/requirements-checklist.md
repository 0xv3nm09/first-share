# Requirements checklist

Every requirement that binds this submission, quoted from the brief rather than
paraphrased into something easier, with the artifact that satisfies it and the
command or link that proves it.

**Status:** ✅ done · ⚠️ partial, with the gap named in the same cell · ❌ not started.

---

## A. Submission requirements

| # | Requirement | Status | Satisfied by | Verify with |
| --- | --- | --- | --- | --- |
| R1 | "A public X post containing a video demo… tagging @buildonbase" | ❌ | — | — |
| R2 | "complete the submission form by 11:59 PM UTC on December 12, 2026" | ❌ | — | — |
| R3 | Public repository, original work | ⚠️ repo exists and is **private**; it goes public at submission | this repository | `gh repo view --json visibility` |
| R4 | Open-source licence at repository root | ✅ | [`../LICENSE`](../LICENSE) (MIT) | GitHub's About sidebar reads "MIT" |
| R5 | A judge can open it cold and see it work | ⚠️ runs locally with **zero keys**; the contract is live but the public URL is still serving an older build | [`../docs/RUN-GUIDE.md`](../docs/RUN-GUIDE.md) | `npm install && npm run start` |
| R6 | One submission per track; the track is chosen on the form | ⚠️ **open decision** — see [`prizes.md`](prizes.md) | — | — |

## B. Scored criteria

| # | Criterion | Status | Satisfied by | Verify with |
| --- | --- | --- | --- | --- |
| R7 | **Traction (50%)** — real usage, verified onchain | ⚠️ **live but small**: 2 clubs, 2 members, 2 proposals, 1 vote, **0 buys** — 3 transactions attributed to the registered Builder Code `bc_ddtgtqp6`, and 9 earlier ones carrying a placeholder code that does not count | [`../evidence/attribution.json`](../evidence/attribution.json) | open any hash at `basescan.org/tx/<hash>` |
| R8 | **Product (25%)** — utility, creativity, execution | ✅ | one fail-closed gate, structural custody guarantee, Inspector, chain-verified receipts | `npm run evidence` → 82 passed |
| R9 | **Build in public (25%)** — dated progress posts | ⚠️ in-repo dated log is genuine; **public posting cadence was not kept** | [`../docs/BUILD_LOG.md`](../docs/BUILD_LOG.md) | `git log --date=short --format='%ad %s'` |

## C. Eligibility

| # | Requirement | Status | Satisfied by | Verify with |
| --- | --- | --- | --- | --- |
| R10 | "projects that enable trading for U.S. users are not in scope" | ✅ enforced in code, not only asserted on the form | eligibility is the **first** condition in `buyState`; an unaffirmed caller is refused `INELIGIBLE` before any upstream call | `npm test -- buy-intent` |
| R11 | "Teams that have previously launched tokens are not eligible by default" | ✅ no token launched — and none can be: the contract has no mint and no token logic | [`../contracts/src/ClubRegistry.sol`](../contracts/src/ClubRegistry.sol) | read it; it is ~200 lines |
| R12 | 18+, not OFAC-sanctioned, one consistent identity | ✅ | — | — |
| R13 | Team ≤ 5 with a named Team Representative | ✅ | — | — |

## D. Platform requirements

| # | Requirement | Status | Satisfied by | Verify with |
| --- | --- | --- | --- | --- |
| R14 | ERC-8021 Builder Code attribution on every transaction | ✅ **exercised on mainnet** — `bc_ddtgtqp6` registered; 3 transactions carry it, the marker visible at the end of each calldata. 9 earlier ones carry a placeholder and cannot be re-attributed | `src/lib/attribution.ts`, `src/core/tx-builder.ts`, per-call `dataSuffix` in `create/page.tsx` and `club-actions.tsx` | `npm test -- attribution` |
| R15 | Build on Base | ✅ targets Base mainnet (8453); B20 tokenised stocks; Aerodrome and o1 routes | `src/core/pause.ts`, `src/core/route-builder.ts` | `grep -rn 'viem/chains' src/` |
| R16 | Testnet permitted and "won't be judged less favorably" | ✅ available as a fallback — `make deploy-sepolia` | [`../Makefile`](../Makefile) | — |

---

## The gap list, in the order a reviewer notices

1. **Redeploy the public URL on the current commit**, with `REGISTRY_ADDRESS`
   set (not only `NEXT_PUBLIC_REGISTRY_ADDRESS` — `registryConfigFromEnv()`
   reads the unprefixed one, so the public variant alone leaves the site in
   demo mode). R5 is the gap a judge hits first.
2. **The first executed buy.** The path is approved and allowanced;
   `buys_executed` is still 0.
3. **More members.** One wallet proves the machinery; several prove traction.
4. **Make the repository public** (R3) and set its About, topics and social
   preview — see [`../REPO-SPEC.md`](../REPO-SPEC.md) §6.
5. **Demo video and X post** (R1), then **the form** (R2).

## The honest ⚠️

Per the house standard, one real miss named rather than hidden:

> **No buy has executed, and the blocker is a venue restriction rather than a
> missing test.** B20 tokens revert transfers initiated by non-whitelisted
> venues: SwapRouter02, UniversalRouter and a direct-pool route all revert with
> empty data on USDC→NVDAc, while QuoterV2's simulation of the identical swap
> succeeds. The Aerodrome fallback therefore cannot work *by design*. The
> approvals and Permit2 allowances are in place; the venue is what stops it.

This is also stated in [`../SYSTEM_CARD.md`](../SYSTEM_CARD.md) and under
"Known gaps — documented not hidden" in the README.
