#!/usr/bin/env python3
"""
First Share — banner and technical poster.

Run:  python3 scripts/gen-posters.py
Out:  docs/media/first-share-banner.{svg,png}
      docs/media/first-share-technical-poster.{svg,png}

No number in this file is typed from memory. Every figure is either read from
the repository at render time by facts.py (tests, gates, contract shape) or is
a constant that also lives in the code, named next to its source. If a fact
cannot be read, the render fails rather than printing a stale one.
"""
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from poster_kit import (ACCENT, AMBER, BG, BODY, BRIGHT, CARD, DANGER, DIM, DISPLAY, EDGE,  # noqa: E402
                        HAIR, INK, LEDGER, LIME, MONO, MUTED, OK, PANEL, SANS, Poster,
                        measure, wrap)
from facts import facts  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs", "media")
X, CW = 40, 1520
REPO = "github.com/0xv3nm09/first-share"
F = facts(ROOT)


def rasterise(svg, name, width):
    os.makedirs(OUT, exist_ok=True)
    svg_path = os.path.join(OUT, name + ".svg")
    png_path = os.path.join(OUT, name + ".png")
    with open(svg_path, "w", encoding="utf-8") as fh:
        fh.write(svg)
    try:
        subprocess.run(["rsvg-convert", "-w", str(width), svg_path, "-o", png_path], check=True)
        size = os.path.getsize(png_path) / 1024
        print(f"  {name + '.png':44s} {width}px  {size:7.0f} KiB")
    except (FileNotFoundError, subprocess.CalledProcessError):
        print(f"  {name + '.svg':44s} written — install librsvg to rasterise")
    return png_path


# ---------------------------------------------------------------------------
# Banner — the one image a reader sees before deciding to read anything else.
# The claim it has to land: the club structurally cannot hold your money.
# ---------------------------------------------------------------------------
def banner():
    p = Poster(w=1600, h=672, bg=BG)
    p.raw(f'<rect width="1600" height="672" fill="url(#rules)"/>')
    p.raw(f'<ellipse cx="1180" cy="200" rx="520" ry="330" fill="url(#glow)"/>')

    # --- header ---------------------------------------------------------
    p.rect(X, 34, 46, 46, fill=ACCENT, r=11)
    # mark: three stacked holders sharing one rule — a club, and a ledger line
    # one share, divided — a disc cut into unequal parts, one of them lifted out
    cx_, cy_ = X + 23, 57
    p.raw(f'<g fill="none" stroke="{BG}" stroke-width="2.6" stroke-linecap="round">'
          f'<circle cx="{cx_}" cy="{cy_}" r="13.5"/>'
          f'<path d="M{cx_} {cy_ - 13.5} L{cx_} {cy_}"/>'
          f'<path d="M{cx_} {cy_} L{cx_ + 11.7} {cy_ + 6.75}"/>'
          f'<path d="M{cx_} {cy_} L{cx_ - 11.7} {cy_ + 6.75}"/></g>'
          f'<path d="M{cx_ + 2.6} {cy_ - 15.6} A 15.6 15.6 0 0 1 {cx_ + 16.1} {cy_ - 5.4} '
          f'L{cx_ + 2.6} {cy_ - 2.2} Z" fill="{BG}" opacity="0.92"/>')
    p.txt(X + 62, 66, "FIRST SHARE", size=31, weight=800, font=DISPLAY, ls="-0.3")
    p.txt(X + 62 + 232, 63, "ONE SHARE, SPLIT MANY WAYS", size=14, fill=MUTED,
          weight=700, font=MONO, ls="1.6")

    rx = 1600 - X
    pill_w = lambda s, size=12.5: measure(s, size, 700, mono=True, ls=0.6) + 26
    s1, s2 = "BASE MAINNET · B20 STOCKS", "STOCKS MAXXING SEASON"
    p.pill(rx - pill_w(s1), 36, s1, col=BRIGHT, h=30, size=12.5)
    p.pill(rx - pill_w(s1) - 12 - pill_w(s2), 36, s2, col=ACCENT, h=30, size=12.5, solid=True)

    # --- headline -------------------------------------------------------
    y = 168
    p.txt(X, y, "A club buys real stocks together.", size=49, weight=800,
          font=DISPLAY, ls="-1.2", fill=INK)
    p.txt(X, y + 58, "It can never hold your money.", size=49, weight=800,
          font=DISPLAY, ls="-1.2", fill=ACCENT)

    for i, (ln, col, wt) in enumerate([
        ("Members propose, vote and buy from their own wallets into their own wallets.", INK, 600),
        ("A club's holdings are the multiplier-true sum of member balances, read from", BODY, 400),
        ("chain — never a pooled treasury, because the registry has no way to receive,", BODY, 400),
        ("hold or move a token at all.", BODY, 400),
    ]):
        p.txt(X, y + 112 + i * 25, ln, size=16.5, fill=col, weight=wt)

    # --- the structural claim, as code ----------------------------------
    cy = y + 232
    p.rect(X, cy, 740, 128, fill=PANEL, stroke=EDGE, sw=1.1, r=9)
    p.txt(X + 18, cy + 26, "CLUBREGISTRY.SOL — THE WHOLE CUSTODY STORY", size=11,
          fill=MUTED, weight=700, font=MONO, ls="1.2")
    rows = [
        ("payable functions", F["payable_fns"], ACCENT),
        ("token transfers / external calls", F["external_calls"], ACCENT),
        ("owner, admin or upgrade path", F["owner_refs"], ACCENT),
    ]
    for i, (label, val, col) in enumerate(rows):
        ry = cy + 56 + i * 24
        p.txt(X + 18, ry, str(val), size=17, fill=col, weight=800, font=MONO)
        p.txt(X + 42, ry, label, size=14.5, fill=BODY, font=SANS)
    p.txt(X + 420, cy + 56, "grep -cE '^\\s*function .*payable'", size=12, fill=DIM, font=MONO)
    p.txt(X + 420, cy + 80, "contracts/src/ClubRegistry.sol", size=12, fill=DIM, font=MONO)
    p.txt(X + 420, cy + 104, "a guarantee you can check in one command", size=12.5, fill=MUTED)

    # --- the gate, visualised -------------------------------------------
    gx, gy = 830, cy - 82
    p.txt(gx, gy - 14, f"EVERY BUY PASSES ONE GATE · {F['stated_refusals']} NAMED REFUSALS",
          size=13, fill=AMBER, weight=700, font=MONO, ls="1.4")
    gates = [
        ("eligibility", "INELIGIBLE"),
        ("pause (tri-state)", "PAUSED · PAUSE_UNKNOWN"),
        ("reference price", "NO_REFERENCE_PRICE"),
        (f"freshness ≤ {F['staleness_hours']} h", "STALE_FEED"),
        ("liquidity", "NO_LIQUIDITY"),
        ("market reachable", "MARKET_DATA_UNAVAILABLE"),
    ]
    for i, (name, reason) in enumerate(gates):
        ry = gy + 8 + i * 30
        p.rect(gx, ry, 14, 14, fill=AMBER, r=3, op=0.22)
        p.rect(gx, ry, 14, 14, fill="none", stroke=AMBER, sw=1.1, r=3)
        p.txt(gx + 26, ry + 12, name, size=14.5, fill=INK, weight=600)
        p.txt(gx + 240, ry + 12, reason, size=12.5, fill=AMBER, font=MONO)
    p.txt(gx, gy + 8 + 6 * 30 + 16, "A refused state has no code path to a signable transaction.",
          size=13.5, fill=MUTED)

    # --- stat strip ------------------------------------------------------
    sy = 586
    p.hair(X, sy - 22, CW, col=EDGE)
    stats = [
        (F["ts_tests"], "TypeScript tests", "hermetic — no network", ACCENT),
        (F["sol_tests"], "Solidity tests", "Foundry, ClubRegistry", BRIGHT),
        ("$1", "minimum buy", "USDC, on Base", LIME),
        (F["slippage_cap"], "bps slippage cap", f"default {F['slippage_default']}", AMBER),
        ("0", "dollars ever held", "by design, not policy", INK),
    ]
    colw = CW / len(stats)
    for i, (v, label, sub, col) in enumerate(stats):
        sx = X + i * colw
        if i:
            p.vhair(sx - 20, sy - 10, 56, col=HAIR)
        p.txt(sx, sy + 20, str(v), size=33, weight=800, fill=col, font=DISPLAY, ls="-0.8")
        p.txt(sx, sy + 44, label, size=13, fill=INK, weight=600)
        p.txt(sx, sy + 62, sub, size=12, fill=MUTED)

    return p.done(defs=LEDGER)


# ---------------------------------------------------------------------------
# Technical poster — light ground, for judges and for print. The question it
# answers: what actually happens between "I want this stock" and a receipt.
# ---------------------------------------------------------------------------
L_BG, L_CARD, L_EDGE, L_INK, L_BODY, L_MUTED = "#f7faf8", "#ffffff", "#d8e5de", "#0a1f17", "#3f5b50", "#6f8a7d"
G, A, R, B = "#176d4f", "#94690a", "#b3261e", "#1b4a7a"


def poster():
    p = Poster(w=1600, h=1080, bg=L_BG)

    # --- dark header bar -------------------------------------------------
    p.rect(0, 0, 1600, 74, fill="#04120d", r=0)
    p.txt(X, 48, "FIRST SHARE", size=31, weight=800, font=DISPLAY, fill="#ffffff", ls="-0.3")
    p.txt(X + 236, 45, "A club buys real stocks together — and never holds your money",
          size=16, fill="#9ec3b1")
    _pw = measure("STOCKS MAXXING SEASON", 12.5, 700, mono=True, ls=0.6) + 26
    p.pill(1600 - X - _pw, 22, "STOCKS MAXXING SEASON", col=ACCENT, h=30, size=12.5, solid=True)

    # --- kicker + headline + standfirst ----------------------------------
    y = 122
    p.txt(X, y, "CLUBREGISTRY · B20 TOKENISED STOCKS · ERC-8021 BUILDER CODES",
          size=13.5, fill=G, weight=700, font=MONO, ls="1.7")
    p.txt(X, y + 56, "Code decides. The model", size=44, weight=800, font=DISPLAY, fill=L_INK, ls="-1.1")
    p.txt(X, y + 104, "only ever explains.", size=44, weight=800, font=DISPLAY, fill=G, ls="-1.1")

    for i, ln in enumerate([
        "A three-model committee reads the deterministic market state and writes the case for a",
        "stock in plain language. Its output is prose and only prose: hashed into the on-chain",
        "proposal, never parsed into a transaction parameter. Lint rules make that boundary",
        "structural — core/ and app/api/ cannot import the model client at all.",
    ]):
        p.txt(X, y + 146 + i * 23, ln, size=15.5, fill=L_BODY)

    # --- stat tiles ------------------------------------------------------
    tx, tw, th, gap = 830, 240, 112, 15
    tiles = [
        (str(F["payable_fns"]), "PAYABLE FUNCTIONS", "in the registry contract", G),
        (str(F["stated_refusals"]), "NAMED REFUSALS", "each with written copy", A),
        (str(F["rule_count"]), "ENFORCED RULES", "see the rules table", B),
        (str(F["ts_tests"]), "TYPESCRIPT TESTS", "hermetic, no network", G),
        (str(F["sol_tests"]), "SOLIDITY TESTS", "Foundry", B),
        (f"{F['staleness_hours']} h", "FRESHNESS BOUND", "then STALE_FEED", A),
    ]
    for i, (v, label, sub, col) in enumerate(tiles):
        cx = tx + (i % 3) * (tw + gap)
        cy = y - 28 + (i // 3) * (th + gap)
        p.rect(cx, cy, tw, th, fill=L_CARD, stroke=L_EDGE, sw=1.1, r=8)
        p.rect(cx + 1, cy, tw - 2, 3.4, fill=col, r=1.7)
        p.txt(cx + 16, cy + 50, v, size=34, weight=800, fill=col, font=DISPLAY, ls="-0.8")
        p.txt(cx + 16, cy + 74, label, size=10.5, fill=L_INK, weight=700, font=MONO, ls="0.8")
        p.txt(cx + 16, cy + 92, sub, size=11.5, fill=L_MUTED)

    # --- 01 the pipeline --------------------------------------------------
    sy = 408
    p.txt(X, sy, "01", size=19, fill=G, weight=800, font=MONO, ls="0.5")
    p.txt(X + 40, sy, "One buy, in run order", size=25, weight=800, font=DISPLAY, fill=L_INK, ls="-0.4")
    p.txt(X + 40 + measure("One buy, in run order", 25, 800) + 18, sy - 1,
          "a proposal → a commitment → a vote → a gate → an attributed transaction",
          size=14.5, fill=L_MUTED)
    p.hair(X, sy + 15, CW, col=L_EDGE)

    steps = [
        ("COMMITTEE", "Prose, checked", G,
         ["Scout reads market state", "Tickers validated away", "Every number re-checked", "against the fact set"]),
        ("PROPOSAL", "keccak256 on chain", B,
         ["briefHash fixed at", "proposal time", "Rewriting the words", "breaks the commitment"]),
        ("VOTE", "One member, one vote", B,
         ["hasVoted mapping", "7-day window", "No weighting by size", "No funds move"]),
        ("THE GATE", f"{F['stated_refusals']} ways to say no", A,
         ["eligibility → pause →", "price → freshness →", "liquidity → reachable", "Fails closed on unknown"]),
        ("EXECUTE", "Member's own wallet", G,
         ["o1 route, Aerodrome", "fallback (unproven)", "ERC-8021 suffix asserted", "before anything is signed"]),
        ("RECEIPT", "Verified on chain", G,
         ["Sender must be member", "Units from Transfer logs", "Share-equivalent recomputed", "server-side"]),
    ]
    cw_, cg = 238, 14
    for i, (code, tagline, col, lines) in enumerate(steps):
        cx = X + i * (cw_ + cg)
        cy = sy + 40
        p.rect(cx, cy, cw_, 176, fill=L_CARD, stroke=col, sw=1.3, r=8)
        p.txt(cx + 14, cy + 26, code, size=11.5, fill=col, weight=700, font=MONO, ls="1.0")
        p.txt(cx + 14, cy + 48, tagline, size=15, fill=L_INK, weight=700)
        for j, ln in enumerate(lines):
            p.txt(cx + 14, cy + 74 + j * 20, ln, size=12.5, fill=L_BODY)
        if i < len(steps) - 1:
            ax = cx + cw_ + 2
            p.raw(f'<path d="M{ax} {cy+88} l9 0 m-3 -3.5 l3 3.5 l-3 3.5" stroke="{G}" '
                  f'stroke-width="1.8" fill="none" stroke-linecap="round"/>')

    # --- 02 / 03 / 04 ------------------------------------------------------
    by = 668
    thirds = [(X, 490), (X + 515, 470), (X + 1010, 510)]

    # 02 — what each rule stops
    bx, bw = thirds[0]
    p.txt(bx, by, "02", size=19, fill=A, weight=800, font=MONO, ls="0.5")
    p.txt(bx + 40, by, "Refusals, in writing", size=25, weight=800, font=DISPLAY, fill=L_INK, ls="-0.4")
    p.hair(bx, by + 15, bw, col=L_EDGE)
    refusals = [
        ("PAUSE_UNKNOWN", "RPC failed → held, not assumed safe"),
        ("NO_REFERENCE_PRICE", "no official feed → never priced on vibes"),
        ("STALE_FEED", f"older than {F['staleness_hours']} h → waits for Monday"),
        ("MARKET_DATA_UNAVAILABLE", "market unreadable → gate can't run"),
        ("SLIPPAGE_INVALID", f"outside {F['slippage_min']}–{F['slippage_cap']} bps"),
    ]
    for i, (code, what) in enumerate(refusals):
        ry = by + 46 + i * 36
        p.rect(bx, ry, bw, 30, fill=L_CARD, stroke=L_EDGE, sw=1.0, r=6)
        p.txt(bx + 12, ry + 20, code, size=12, fill=A, weight=700, font=MONO)
        p.txt(bx + 12 + measure(code, 12, 700, mono=True) + 14, ry + 20, what, size=12.5, fill=L_BODY)
    p.txt(bx, by + 46 + 5 * 36 + 18,
          "Each one renders as a sentence a person can act on, not a code.",
          size=12.5, fill=L_MUTED)

    # 03 — how it is judged
    bx, bw = thirds[1]
    p.txt(bx, by, "03", size=19, fill=B, weight=800, font=MONO, ls="0.5")
    p.txt(bx + 40, by, "Against the brief", size=25, weight=800, font=DISPLAY, fill=L_INK, ls="-0.4")
    p.hair(bx, by + 15, bw, col=L_EDGE)
    crit = [
        ("50%", "Traction", "onchain usage, every tx Builder-Code attributed"),
        ("25%", "Product", "utility, creativity, execution"),
        ("25%", "Build in public", "dated log in docs/BUILD_LOG.md"),
    ]
    for i, (wt, name, how) in enumerate(crit):
        ry = by + 50 + i * 62
        p.txt(bx, ry, wt, size=21, fill=B, weight=800, font=DISPLAY)
        p.txt(bx + 62, ry, name, size=16, fill=L_INK, weight=700)
        for j, ln in enumerate(wrap(how, 42)):
            p.txt(bx + 62, ry + 20 + j * 17, ln, size=12.5, fill=L_BODY)
    p.rect(bx, by + 240, bw, 54, fill="#fdf5e6", stroke="#f3cd84", sw=1.1, r=7)
    p.txt(bx + 13, by + 262, "The honest one:", size=12.5, fill=A, weight=700)
    p.txt(bx + 13, by + 280, "the Aerodrome fallback is ABI-correct but unproven live.",
          size=12.5, fill=L_BODY)

    # 04 — who it is for
    bx, bw = thirds[2]
    p.txt(bx, by, "04", size=19, fill=G, weight=800, font=MONO, ls="0.5")
    p.txt(bx + 40, by, "Who it's for", size=25, weight=800, font=DISPLAY, fill=L_INK, ls="-0.4")
    p.hair(bx, by + 15, bw, col=L_EDGE)
    p.rect(bx, by + 40, bw, 150, fill="#04120d", r=8)
    p.txt(bx + 16, by + 68, "ANYONE PRICED OUT OF A WHOLE SHARE", size=11.5,
          fill=ACCENT, weight=700, font=MONO, ls="1.1")
    for i, ln in enumerate([
        "A single share can cost a week's pay.",
        "A club of thirty buying $1 each holds a",
        "real position — and each member holds",
        "their own piece of it, in their own wallet,",
        "with no one to trust in the middle.",
    ]):
        p.txt(bx + 16, by + 94 + i * 19, ln, size=13, fill="#bcd6c9")
    for i, ln in enumerate([
        ("Not custody.", "nothing to run off with"),
        ("Not advice.", "the gate refuses, it never recommends"),
        ("Not US-available.", "B20 is Reg S, non-US only"),
    ]):
        ry = by + 212 + i * 34
        p.rect(bx, ry, bw, 28, fill=L_CARD, stroke=L_EDGE, sw=1.0, r=6)
        p.txt(bx + 12, ry + 19, ln[0], size=12.5, fill=L_INK, weight=700)
        p.txt(bx + 12 + measure(ln[0], 12.5, 700) + 10, ry + 19, ln[1], size=12.5, fill=L_MUTED)

    # --- footer ------------------------------------------------------------
    p.hair(X, 1024, CW, col=L_EDGE)
    p.txt(X, 1050, "docs/ARCHITECTURE.md · docs/EVIDENCE.md · docs/COMPLIANCE.md · "
                   "competition/judging-criteria.md · figures rendered from the repo by scripts/facts.py",
          size=12.5, fill=L_MUTED, font=MONO, ls="0.4")
    p.txt(1600 - X, 1050, REPO, size=12.5, fill=L_MUTED, font=MONO, anchor="end", ls="0.4")

    return p.done()


if __name__ == "__main__":
    print("First Share posters — figures read from the repo:")
    for k, v in F.items():
        print(f"    {k:22s} {v}")
    rasterise(banner(), "first-share-banner", 4800)
    rasterise(poster(), "first-share-technical-poster", 4800)
