# Rules summary

Sources: the event page and its FAQ (<https://www.base.org/stocksmaxxing>), the
Official Rules at `/stocksmaxxing/rules`, the Base Request for Builders
(1 Sep 2026), and `docs.base.org`. Read live 22 Nov 2026, re-checked 25 Nov and
11 Dec 2026. Quoted wording is in quotation marks; everything else is a
restatement and marked as one.

---

## 1. Deadline

> "complete the submission form by 11:59 PM UTC on December 12, 2026"

The Official Rules say the Quest "ends December 12, 2026". **12 Dec 2026,
23:59 UTC is binding.**

⚠️ **A stale date is still live on the application form**, which shows "Ends
December 5, 2026, 11:59pm EST" in its conditions. That is the pre-extension
date. The season was extended from 5 Dec; the FAQ and the Rules both say 12 Dec,
and UTC is the timezone either way. Anyone working from the form's text alone
would submit a week early or assume they had missed it.

Per the FAQ: **"Didn't register? You can still submit"** — the application form
is not a hard gate on submitting. The form is sign-in-gated (a Google account is
required to open it).

---

## 2. What a submission is

Three things, per submission:

1. **A public X post containing a video demo** explaining the project, **tagging
   @buildonbase**. Loom is acceptable for the video.
2. **The official Submission Form**, carrying the X post link and the track.
   A submission "is not complete until Base receives the form".
3. Anything additional required by the chosen Track Section.

---

## 3. Tracks, and whether one project can enter two

The three tracks, in the brief's own wording:

1. **Meme and Community Economies** — "Build new ways to organize memes and
   communities around tokenized equities."
2. **Agentic Stock Finance** — "Build agents that research, earn or trade around
   tokenized stocks in novel ways."
3. **Programmable Stock Markets** — "Create net-new stock market primitives,
   e.g., custom portfolios, indexes, structured products, financing tools,
   prediction markets, and market infrastructure."

Each track has its own Base prize pool and is judged separately; submissions
compete only within their track.

**The two-track question, answered from the rules.** "Each entrant or team may
submit **one Submission per track**", so a team may enter all three. But "a
**single project** may enter multiple tracks **only if the Quest Page allows
it**" — and the Quest Page says "Pick a track" and allows no cross-entry.

*Restatement:* two tracks means two genuinely different products, each with its
own X post and form entry. They may share a codebase and an engine; they must
not be one product described twice, which a judge comparing them would read as
padding. **First Share is one project, entering one track.**

Partner prizes stack: "A Submission may win both a Track prize and a Partner
Track prize."

---

## 4. Eligibility

| Check | Requirement | This entry |
| --- | --- | --- |
| Age | 18+ | ✅ |
| Sanctions | Not resident in an OFAC-sanctioned country | ✅ |
| US users | "Any projects that **enable trading for U.S. users are not in scope**" | ✅ by construction — see below |
| Prior token | "Teams that have previously launched tokens are **not eligible by default**" | ✅ no token has been launched, by this team or this project |
| Team | Up to 5, with one named Team Representative who receives and splits the prize | ✅ |
| Identity | One consistent identity throughout; submissions via automation or multiple accounts are void | ✅ |

**On the US restriction, which is a product constraint and not just a form
answer.** Coinbase's B20 tokenized stocks are issued under Coinbase Onchain SPV
Ltd (ADGM) as Reg S instruments, available to non-US persons only. First Share
carries that restriction into the code: eligibility is the **first** condition
in the buy gate, before pause, price, freshness or liquidity, and an
unaffirmed caller is refused `INELIGIBLE` before any upstream call is made.
The disclaimer is on the club page, not buried in a footer.

---

## 5. Payout and verification

Prizes pay in **USDC on Base**, to a wallet — no wire, no bank, no FX.

Verification happens **within 7 days of notification** and may require, from
every team member: ID, proof of age and residence, sanctions screening, a
**W-8BEN** for non-US recipients, a wallet address, and signed releases.
Delivery normally follows within 30 days.

⚠️ *Operational note, not a rule:* a 7-day verification clock running over a
holiday period is how prizes get forfeited. Documents should be ready before the
deadline, not sourced after a win.

---

## 6. Testnet

> "Testnet deployment is permitted if gas fees are a concern, and testnet
> entries won't be judged less favorably."

Explicit and unusual, and worth reading precisely: it is about the **deployment
target**, not about whether the usage is real. It removes the cost excuse for a
high-transaction product. It does not make volume from wallets you control into
traction — **manipulating traction metrics is an explicit disqualification
ground.**

---

## 7. Attribution — the one piece of required plumbing

Traction is "verified onchain", and ERC-8021 Builder Codes are how that
attribution is carried.

*Corrected against the live docs on 22 Nov, because the obvious guess is wrong:*
registration is **not** at `base.dev`. Register the project on the Base
Dashboard (`dashboard.base.org`), then read the code under **Settings → Project
Settings → Builder Code**, switching the format selector to **Encoded String**
to copy the full hex suffix.

- **Suffix format:** appended to the end of calldata and read backwards — a
  16-byte marker `0x8021…8021`, one schema byte, one length byte, then
  comma-separated ASCII codes. Contracts ignore it; offchain indexers extract it
  afterwards. Cost is ~16 gas per non-zero byte.
- **Helper:** `Attribution.toDataSuffix({ codes: [...] })` from `ox/erc8021`;
  decode with `Attribution.fromData`. Requires viem ≥ 2.45.0.
- ⚠️ **wagmi trap:** a `dataSuffix` set in `createConfig` is **not** applied to
  connector-client transactions (wagmi #5248). It must be passed on each
  `useWriteContract` / `useSendTransaction` call. First Share does exactly that
  — see `src/app/create/page.tsx` and `src/app/_components/club-actions.tsx`.
- **Verify a transaction:** the last 16 bytes of its input on BaseScan show the
  repeating `8021` pattern.

Everything on this page that First Share depends on is restated as a testable
row in [`requirements-checklist.md`](requirements-checklist.md).
