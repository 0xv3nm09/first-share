# Design

What the interface is made of, why it looks the way it does, and how to extend
it without it drifting. Written so the next change is a decision rather than a
guess.

---

## 1. The brief, in one line

A product that handles other people's money and whose signature behaviour is
**refusing clearly**. So the interface has two jobs: look solid enough to be
trusted with a dollar, and make a refusal legible enough that it reads as care
rather than failure.

Everything below follows from that.

---

## 2. Where the look came from

Benchmarked against `0xv3nm09/mandate` — specifically its operator console,
which is the closest comparable: a dense, live, evidence-first surface where
the value has to be visible before the configuration that produced it.

| Mandate does | What was taken |
| --- | --- |
| Navigation marks the active section | Active nav state: a tinted, bordered pill with `aria-current` |
| Tagline rides with the wordmark | "one share, split many ways" sits beside it |
| Icons on nav items | Same — it is what makes a navbar read as a product rather than a list |
| Console opens with headline metrics, then config | `/stack` opens with a six-figure metric row above the layer table |
| Mono eyebrow above a page title | `.eyebrow` — on page headers only, never above every heading |
| Reason codes on every verdict row | Verdict pills carry the refusal name and the figure that caused it |

**What was deliberately not taken.** Mandate is flat and light: single-weight
borders, no elevation, a near-white ground. First Share is dark and
dimensional, because its identity is the deep green ledger already used on the
banner and the technical poster, and a reviewer who sees the poster then opens
the site should recognise the same object.

---

## 3. The material: a lit plate on a dark ground

Depth here comes from **layering and light**, not from drop shadows under
identical cards.

- Every raised surface carries `--plate-highlight` — a 1px inset top highlight,
  as if light falls from above. This single line is most of what makes a
  surface read as a physical object.
- Elevation is a three-step scale (`--shadow-1/2/3`), each a *layered* shadow
  (a tight contact shadow plus a wide soft one), not one blur reused.
- Plates carry a one-degree vertical gradient, which is what a lit panel does.
- Two very soft fixed pools of light sit behind the page, so a dark ground does
  not read as a black rectangle.

Radius is a **scale** (`--r-sm` → `--r-xl` → `--r-pill`), applied by role: pills
are pills, plates are `--r-lg`, the hero is `--r-xl`. One radius on everything
is the tell of a template.

---

## 4. Colour

All tokens live in `src/app/tokens.css`. There is **one scheme**, fully
designed, rather than two half-designed ones.

| Role | Token | Meaning |
| --- | --- | --- |
| Ground | `--ink-900` … `--ink-300` | Deep green-black. Never pure black |
| Brand | `--green-400` (`#27c08a`) on dark | Value, success, anything that worked |
| **Held** | `--amber-400` (`#e0a53d`) | Refused, stale, pending — a first-class state, not a borrowed warning |
| Alarm | `--red-400` | Paused, broken |

**Brass earns its place.** The product's signature move is declining to act and
saying why. That deserves a colour of its own rather than a red that says
"error", because a refusal here is the system working.

**Meaning never rests on colour alone.** Verdict pills carry a dot as well as a
hue, so they survive greyscale, colour-blindness, and a photograph of a screen
— which is how most people will first see this.

---

## 5. Type

**No webfont, on purpose.** A font CDN is a build-time dependency and a request
on the reviewer's first paint. `next/font` with Space Grotesk and IBM Plex was
wired and reverted when the build could not reach `fonts.googleapis.com`:
shipping something unverifiable was the worse trade. To adopt one later, change
the three `--font-*` variables and nothing else.

Distinctiveness therefore comes from **treatment**: very tight, very heavy
display type (`-0.03em`, weight 700) against a generous body measure, with
**tabular figures everywhere numbers appear**. That last one is not cosmetic —
this interface is mostly numbers, and a holdings column has to line up on the
decimal without anyone hand-laying a table.

---

## 6. Components, and the one that matters most

Everything shared lives in `src/app/globals.css`; layout lives in
`src/app/page.module.css`; the header has its own module.

**Buttons** are physical: a lit top edge, a shadow beneath, and a press that
moves the control down onto the page.

**The disabled button is the most important component in the product.** A
disabled buy button carrying a written reason *is* the signature moment, so it
is designed as a legible state — not a faded afterthought. The reason sits
beneath it in brass, in a sentence with the figure that caused it:

> The US market is closed for the weekend. The last official price is 33 hours
> old. Buying reopens Monday.

Not `STALE_FEED`.

**Verdict pills** (`.pill--fresh` / `--stale` / `--paused`) are the other half
of that: how a member learns the market is shut.

**`.note` vs `.hash`** — mono prose breaks on word boundaries; a 66-character
hex may break anywhere because it contains no words. Using `.hash` for prose is
what once split "fixture" across a line as "fixtu / re" on every row of the
system-state table.

---

## 7. Showing value: the pages that carry data

Two pages do the persuading, and they follow the same rule — **state what
happened before explaining how it works.**

**The landing page**, in order: stat strip → the problem → what this does that a
pooled app can't → how it works → *into* the live product → who it's for → the
stack → honest status. Each capability card ends in a **receipt**: the literal
command that checks it (`grep -cE '^\s*function .*payable' → 0`). Claim and
proof sit together rather than in different documents.

**`/stack`** opens with the metric row — clubs, proposals, votes, attributed
transactions, named refusals, buys executed — then the layer table. The honest
zero (`0 buys executed`) sits *in* that row with everything else, not in a
footnote. A number you have to hunt for reads as a number someone hid.

Thin-data pages (`/create`, `/clubs`) are deliberately left plain. Density
there would be padding, and padding is visible.

---

## 8. Responsive

A reading column at 980px; one breakpoint at 760px and one at 620px.

Under 620px the holdings table stops being a table and becomes **one labelled
record per row** (`td::before { content: attr(data-label) }`). Nothing
truncates, nothing scrolls sideways.

Verified on every page at 1280px and 360px by `npm run shots`, which fails the
build if any page overflows horizontally **or does not actually render** — it
used to photograph Next's error boundary and report success, because an error
page does not overflow.

---

## 9. Motion

One orchestrated moment: the hero's three share plates settle on load. Hover
transitions only on interactive elements. `prefers-reduced-motion` zeroes both
duration tokens and every transition — the layout is identical, it simply
arrives.

Fade-and-slide-up on every section is the generic default and reads as
generated. It is not used here.

---

## 10. Extending it

1. **Never introduce a raw colour or size.** If a token does not exist for what
   you need, add it to `tokens.css` with a comment saying what it is for.
2. **New raised surface?** Use `.plate` or copy its three lines — gradient,
   `--plate-highlight`, layered shadow. A surface without the lit edge will
   look pasted on.
3. **New number on screen?** Give it tabular figures.
4. **New state?** Give it a shape or a dot as well as a colour.
5. **Re-shoot and look.** `npm run shots`. Every UI defect recorded in
   `docs/FEEDBACK.md` — the duplicate connect button, the words breaking
   mid-token, the nav that existed on only one page — was found by looking at
   the rendered page, never by a test.

Artifacts: `docs/screenshots/` (10 images, both widths, regenerated by
`npm run shots`), `docs/media/` (banner and technical poster, regenerated by
`npm run posters`, every figure read from source by `scripts/facts.py`).
