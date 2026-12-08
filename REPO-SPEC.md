# REPO-SPEC — First Share

**Tier: T1 Showcase.** A judged hackathon submission read cold by people who will not talk to us.
**Brief:** Base "Stocks Maxxing Season" — https://www.base.org/stocksmaxxing · Official Rules at /stocksmaxxing/rules
**Deadline:** 12 Dec 2026, 23:59 UTC
**Judged state tag:** `v1.0-submission` — TODO(evidence): `git tag v1.0-submission && git push --tags`

**Positioning:** A group buys real tokenized stocks together on Base; the club votes, every member
buys from their own wallet, and no model can move a dollar — code decides, the LLM only explains.

---

## 1. Hard requirements → status → evidence

Requirements lifted from the event page, the FAQ and the Official Rules.

| # | Requirement (from brief) | Status | Satisfied by | Verify with |
|---|---|---|---|---|
| R1 | Public X post containing a video demo, tagging @buildonbase | ❌ | — | — |
| R2 | Official Submission Form completed by 11:59 PM UTC, 12 Dec 2026 | ❌ | — | — |
| R3 | Public repo, original work | ⚠️ repo is local only; **no git remote exists** | this repo | `git remote -v` |
| R4 | Open-source licence at root | ✅ | `LICENSE` (MIT) | GitHub About sidebar shows "MIT" |
| R5 | Reachable demo a judge can open cold | ❌ not deployed | — | — |
| R6 | **50% — Traction: real usage, verified onchain** | ❌ **0 clubs, 0 members, 0 buys** | — | `sqlite3 firstshare-indexer.db "select count(*) from buys"` |
| R7 | Builder Code (ERC-8021) attribution on every transaction | ⚠️ implemented, **never exercised** — no `BUILDER_CODE` set, nothing broadcast | `src/lib/attribution.ts`, `src/core/tx-builder.ts` | `npm test -- attribution` |
| R8 | **25% — Product: utility, creativity, execution** | ✅ | Inspector, fail-closed gate, chain-verified receipts | `npm test` (85 tests) |
| R9 | **25% — Build in public: dated progress posts + community growth** | ❌ no public posts; 8 commits, unpushed | — | — |
| R10 | Contract deployed and verified | ❌ never deployed to any chain | `contracts/src/ClubRegistry.sol` | `ls contracts/broadcast` |
| R11 | Must not enable trading for US users | ✅ | eligibility gate before first buy | `npm test -- buy-intent` |
| R12 | Team has not previously launched a token | ✅ | n/a | — |
| R13 | Entrant 18+, not OFAC-sanctioned | ✅ | — | — |
| R14 | One submission per track; track chosen on the form | ⚠️ **track decision open** — see `../stocksmaxxing-13-prize-eligibility-finding.md` | — | — |
| R15 | Testnet permitted, not judged less favourably | ✅ available as fallback | — | — |

**Seven of fifteen are ❌, and six of those are one unblocking session: remote → keys → deploy → first buy → post → form.**

---

## 2. Required-file manifest (T1)

| Path | Why it exists | Status |
|---|---|---|
| `README.md` | The only document most readers open | ⚠️ 77 lines; blueprint wants 250–330 |
| `LICENSE` | MIT at root so GitHub detects it | ✅ |
| `.gitignore` | No secrets, no build output | ✅ verified: no `.env`, `.db`, `node_modules` in history |
| `.env.example` | A reader configures without asking | ✅ every variable commented |
| `Makefile` | One command per intent | ❌ |
| `.github/workflows/ci.yml` | A badge that means something — must assert the core guarantee | ❌ |
| `.github/workflows/pages.yml` | The demo outlives the event | ❌ |
| `SYSTEM_CARD.md` | Agent identity, hard boundaries, limitations | ❌ **high value — the boundaries here are code-enforced, which is the whole pitch** |
| `THIRD-PARTY-NOTICES.md` | Licence hygiene | ❌ |
| `docs/ARCHITECTURE.md` | How it works, with file references | ❌ |
| `docs/EVIDENCE.md` | Criteria → proof | ❌ |
| `docs/RESULTS.md` | Measured outcome, rendered from artifacts | ❌ |
| `docs/FEEDBACK.md` | Build retrospective — sponsors score this, almost nobody writes it | ❌ **cheapest credibility available; the material already exists** |
| `docs/DIAGRAMS.md` | Mermaid, renders on GitHub | ❌ |
| `docs/MODEL_CARD.md` | Which model does what, and what it may not do | ❌ |
| `docs/RUN-GUIDE.md` | Zero to running | ❌ |
| `docs/COMPLIANCE.md` | Reviewer-facing rules checklist with links | ❌ |
| `docs/screenshots/` | `cover.png`, `poster.png`, claimed UI states | ❌ — `scripts/shoot.mjs` and `shoot-inspector.mjs` exist to generate them |
| `evidence/` | Raw machine artifacts the docs render from | ❌ |
| `eval_cases/` + `eval_results/` | Benchmark source of truth and raw output | ❌ |
| `index.html` | Pages entry stub | ❌ |

**Dropped with reason:** `docs/<SPONSOR>.md` — no sponsor tool is wired yet. Becomes required the
moment o1 or Vultr is called live; then it is `docs/O1.md` and `docs/VULTR.md` with literal payloads.

---

## 3. Evidence map plan — `docs/EVIDENCE.md`

| Criterion (weight) | What First Share does | Proof |
|---|---|---|
| Traction (50%) | Each member generates join + vote + buy; voting recurs | `evidence/attribution.json` — every tx hash with its decoded Builder Code suffix. **Currently empty.** |
| Product (25%) | One fail-closed gate; Inspector shows the call, the maths and the proof behind every number | `evidence/UC-05-refusal.json`, `npm test` |
| Build in public (25%) | Dated posts + commit log | `docs/FEEDBACK.md` + the X thread |

**60-second tour** (write once there is a live URL):
1. Open the club page cold — holdings render with no wallet.
2. Tap `⌃` on a holding — Inspector shows the Coinbase API call, the multiplier arithmetic, the BaseScan link.
3. Open it on a weekend — the buy is refused, in plain words, with the timestamp that caused it.
4. Open `/stack` — rule-hit counters show the gates firing, and the suffix-coverage meter reads 100%.

---

## 4. Gap list, ranked by what a reviewer notices first

| # | Gap | Cost | Why this order |
|---|---|---|---|
| 1 | **No git remote** | 10 min | R3 unmet; the repo cannot be submitted at all |
| 2 | **Not deployed; zero transactions** | 3 h | R6 is 50% of the score and reads zero |
| 3 | **No build-in-public posts** | 20 min/day | R9 is 25% + a separate $6,000 community-voted award |
| 4 | **Track decision open** | 15 min | Meme pays $10k; Agentic pays $20k and the partner money is unreachable either way |
| 5 | No demo video | 3 h | R1 — hard requirement |
| 6 | `SYSTEM_CARD.md` | 1 h | States the code-enforced boundary; it is the differentiator in writing |
| 7 | `docs/FEEDBACK.md` | 1 h | Material already exists: `pausedFeatures()` reverting, the wall-clock replay bug, the NAV-feed discovery |
| 8 | README to blueprint | 2 h | Written last, from the finished docs |
| 9 | CI that asserts the guarantee | 1 h | Assert no model output reaches a tx parameter — not just lint |
| 10 | Screenshots / poster | 1 h | Scripts exist; needs a running app |
| 11 | `docs/ARCHITECTURE.md` + `DIAGRAMS.md` | 2 h | Zone diagram already specified in the workbook |
| 12 | `evidence/`, `eval_*`, Pages, Makefile, notices | 3 h | Only meaningful once there are real runs to record |

---

## 5. The honest ⚠️

Per the standard, one real miss, named rather than hidden:

> **The Aerodrome fallback has never been exercised against live liquidity.** The ABI was rewritten
> against the real `IRouter.sol` and the degraded path is wired with `degradedFrom: "o1"`, but no
> swap has gone through it. `/stack` says so on the page rather than claiming a working fallback.

This stays stated in `SYSTEM_CARD.md` and in the README's "Known gaps — documented not hidden".

---

## 6. GitHub surface — to set at push

- **About:** "A group buys real tokenized stocks together on Base. The club votes; everyone holds their own shares." (<120 chars, no emoji)
- **Topics:** `base` `onchain` `tokenized-stocks` `erc8021` `builder-codes` `nextjs` `foundry` `ai-agents` `stocks-maxxing`
- **Website:** the live demo URL once deployed
- **Pages:** enabled via `pages.yml`; goes live when the repo is public
- **Social preview:** `docs/screenshots/poster.png`
- **License detected:** confirm the sidebar reads "MIT"
- **Release:** tag `v1.0-submission` at the judged commit
- **Default branch:** `main`, clean history — verified: no archives, no build output, no secrets
