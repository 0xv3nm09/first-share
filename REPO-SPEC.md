# REPO-SPEC — First Share

**Tier: T1 Showcase.** A judged hackathon submission, read cold by people who
will not talk to us.
**Brief:** Base "Stocks Maxxing Season" — <https://www.base.org/stocksmaxxing> ·
Official Rules at `/stocksmaxxing/rules`
**Deadline:** 12 Dec 2026, 23:59 UTC
**Judged state tag:** `v1.0-submission` — TODO(evidence): `git tag v1.0-submission && git push --tags`

**Positioning:** A group buys real tokenised stocks together on Base. The club
votes, every member buys from their own wallet, and no model can move a dollar
— code decides, the model only explains.

**Last audited:** 11 Dec 2026, against commit `HEAD`.

---

## 1. Hard requirements → status → evidence

The full table, quoted from the brief rather than paraphrased, lives in
[`competition/requirements-checklist.md`](competition/requirements-checklist.md).
Summarised here:

| Group | Status |
| --- | --- |
| Licence, original work, US-user restriction, no prior token, eligibility | ✅ 6 of 6 |
| Product (25%) — utility, creativity, execution | ✅ |
| Zero-key path a judge can run cold | ✅ locally; ⚠️ no public URL yet |
| Repository public | ⚠️ private until submission |
| Builder Code attribution | ✅ exercised on mainnet — 3 transactions carry `bc_ddtgtqp6`; 9 earlier ones carry a placeholder and do not count |
| Build in public (25%) | ⚠️ in-repo dated log genuine; public cadence not kept |
| **Traction (50%)** | ⚠️ **live but small** — 2 clubs, 2 members, 2 proposals, 1 vote, **0 buys** — 3 transactions attributed to the registered Builder Code `bc_ddtgtqp6`, and 9 earlier ones carrying a placeholder code that does not count |
| Deployed + verified contract | ✅ [`0x69920F147E4b6DAe1694fD278854B89C70500d34`](https://basescan.org/address/0x69920F147E4b6DAe1694fD278854B89C70500d34), block 69147077 |
| Live URL, demo video, X post, form | ❌ 4 of 4 — the public URL is still on an older build |

**Deploy and attribution are done.** What remains: a Vercel redeploy on the
current commit with the registry configured, the first executed buy, then
public → video → form.

---

## 2. Required-file manifest (T1)

| Path | Why it exists | Status |
| --- | --- | --- |
| `README.md` | The only document most readers open | ✅ 281 lines, blueprint order, every figure traced |
| `LICENSE` | MIT at root so GitHub detects it | ✅ |
| `.gitignore` | No secrets, no build output | ✅ history verified clean: no `.env`, `.db`, `node_modules` |
| `.env.example` | Configure without asking us | ✅ every variable commented with its degraded behaviour |
| `Makefile` | One command per intent | ✅ `setup`, `dev`, `check`, `test`, `deploy-*` |
| `.github/workflows/ci.yml` | A badge that means something | ✅ **asserts the guarantees**, not just lint — see §3 |
| `SYSTEM_CARD.md` | Agent identity, hard boundaries, limitations | ✅ 9 boundaries, each with a one-command check |
| `THIRD-PARTY-NOTICES.md` | Licence hygiene | ✅ 20 packages + the regeneration command |
| `docs/ARCHITECTURE.md` | How it works, with file references | ✅ trust zones + gate diagram |
| `docs/EVIDENCE.md` | Criteria → proof | ✅ |
| `docs/FEEDBACK.md` | Build retrospective | ✅ 7 platform findings, 8 own defects |
| `docs/RUN-GUIDE.md` | Zero to running | ✅ |
| `docs/DEPLOY-VERCEL.md` | The runbook actually followed | ✅ incl. the honest serverless constraint |
| `docs/BUILD_LOG.md` | Dated trail | ✅ |
| `competition/` | The brief's rules and judging | ✅ 4 documents |
| `evidence/` | Machine artifacts documents render from | ⚠️ `tests.json` only; `attribution.json` lands with the first buys |
| `docs/media/` | Banner + technical poster | ✅ both, SVG + PNG at 4800px |
| `scripts/facts.py` | No figure typed by hand | ✅ raises rather than print a stale number |
| `docs/screenshots/` | Claimed UI states | ❌ `scripts/shoot.mjs` exists; needs a running app |
| `docs/MODEL_CARD.md` | Per-role model detail | ⚠️ **folded into `SYSTEM_CARD.md` §3** — a separate card would be two sources of truth for three roles |
| `docs/COMPLIANCE.md` | Reviewer-facing rules checklist | ⚠️ **is `competition/requirements-checklist.md`** — same reason |
| `docs/RESULTS.md` | Measured outcome | ❌ nothing measured yet; `evidence/tests.json` is the only real artifact and the README renders it |
| `eval_cases/` + `eval_results/` | Benchmark | ❌ **dropped with reason:** there is no classification task here to benchmark. The analogue is the gate's refusal matrix, which is unit-tested |
| `.github/workflows/pages.yml` | The demo outlives the event | ❌ **dropped with reason:** Pages cannot build this Next.js app usefully, and Pages on a private repo needs a paid plan. Vercel's demo deploy serves the same purpose — see `docs/DEPLOY-VERCEL.md` |
| `docs/<SPONSOR>.md` | One doc per sponsor tool | ❌ **dropped with reason:** no sponsor tool is wired live yet. Becomes required the moment o1 or Vultr is called with a real key; then it is `docs/O1.md` / `docs/VULTR.md` with literal payloads |

---

## 3. What CI asserts

Beyond types, lint and tests, the workflow asserts the three claims the product
makes. Any of them failing fails the build.

| # | Guarantee | How it is asserted |
| --- | --- | --- |
| 1 | The club cannot hold or move value | greps `ClubRegistry.sol` for payable functions, transfers/external calls/`delegatecall`, and any owner or upgrade surface; non-zero fails |
| 2 | No model can reach a transaction | `npx eslint .` — the `no-restricted-imports` boundaries are the enforcement, named as such in the step |
| 3 | Documented figures still match source | `scripts/facts.py`, which raises if a source moved or the recorded run was not green |
| + | The suite stays hermetic | fails if any test reaches the network directly, so the fix for D7 cannot regress on a connected runner |
| + | A fresh clone can build the contracts | the contracts job fetches `forge-std` itself |

---

## 4. Gap list, ranked by what a reviewer notices first

| # | Gap | Cost | Why this order |
| --- | --- | --- | --- |
| 1 | **Redeploy Vercel on the current commit, with `REGISTRY_ADDRESS` set** | 15 min | The public URL is serving an older build in demo mode; `NEXT_PUBLIC_REGISTRY_ADDRESS` alone does **not** flip it — `registryConfigFromEnv()` reads the unprefixed one |
| 2 | **The first executed buy** | 1 h | The buy path is approved and allowanced but `buys_executed` is 0 |
| 3 | **More members** | — | One wallet is a demo; several real members is traction |
| 5 | **Make the repo public** + About, topics, social preview | 10 min | R3; §6 below |
| 6 | Demo video + X post tagging @buildonbase | 2 h | Hard requirement |
| 7 | Submission form | 15 min | Hard requirement; the track is chosen here |
| 8 | `docs/screenshots/` | 30 min | Harness exists; needs the app running |
| 9 | Exercise the Aerodrome fallback | 1 h | Retires the honest ⚠️ |

---

## 5. The honest ⚠️

One real miss, named rather than hidden:

> **No buy has executed, and the blocker is a venue restriction rather than a
> missing test.** B20 tokens revert transfers initiated by non-whitelisted
> venues: SwapRouter02, UniversalRouter and a direct-pool route all revert with
> empty data on USDC→NVDAc, while QuoterV2's simulation of the identical swap
> succeeds. The Aerodrome fallback therefore cannot work *by design*. The
> approvals and Permit2 allowances are in place; the venue is what stops it.

Stated identically in `SYSTEM_CARD.md`, `docs/EVIDENCE.md`,
`competition/requirements-checklist.md` and the README's "Known gaps".

---

## 6. GitHub surface — to set when the repo goes public

- **About:** "A club buys real tokenised stocks together on Base. Everyone holds
  their own shares." (<120 chars, no emoji)
- **Topics:** `base` `onchain` `tokenized-stocks` `erc8021` `builder-codes`
  `nextjs` `foundry` `solidity` `stocks-maxxing`
- **Website:** the Vercel demo URL
- **Social preview:** `docs/media/first-share-banner.png`
- **License detected:** confirm the sidebar reads "MIT"
- **Release:** tag `v1.0-submission` at the judged commit
- **Default branch:** `master`, clean history — verified: no archives, no build
  output, no secrets, no committed `node_modules`

---

## 7. Open decision

**Which track.** The Meme track was chosen in November for its prize pool and
partners; both reasons weakened once the partner money turned out to be
launch-gated. Agentic Stock Finance pays double the Base pool and is arguably
the better fit for a product whose central claim is that a model proposes while
code authorises. The track is chosen on the submission form and nothing has been
submitted, so it remains live. Analysis in
[`competition/prizes.md`](competition/prizes.md).
