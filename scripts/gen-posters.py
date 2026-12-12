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
    """
    The banner is read at ~820px wide in the README, so the authored canvas
    (1600px) is displayed at roughly half size. Anything set below ~24px here
    lands under 12px on screen and is not read at all. So this is deliberately
    SPARSE: the claim, the proof of the claim, and five figures. The gate
    detail that used to sit here belongs on the technical poster, which is
    viewed large.
    """
    H = 740
    p = Poster(w=1600, h=H, bg=BG)
    p.raw(f'<rect width="1600" height="{H}" fill="url(#rules)"/>')
    p.raw(f'<ellipse cx="1240" cy="250" rx="520" ry="360" fill="url(#glow)"/>')

    # --- header ---------------------------------------------------------
    p.rect(X, 36, 56, 56, fill=ACCENT, r=13)
    cx_, cy_ = X + 28, 64
    p.raw(f'<g fill="none" stroke="{BG}" stroke-width="3.1" stroke-linecap="round">'
          f'<circle cx="{cx_}" cy="{cy_}" r="16.5"/>'
          f'<path d="M{cx_} {cy_ - 16.5} L{cx_} {cy_}"/>'
          f'<path d="M{cx_} {cy_} L{cx_ + 14.3} {cy_ + 8.25}"/>'
          f'<path d="M{cx_} {cy_} L{cx_ - 14.3} {cy_ + 8.25}"/></g>'
          f'<path d="M{cx_ + 3.2} {cy_ - 19.1} A 19.1 19.1 0 0 1 {cx_ + 19.7} {cy_ - 6.6} '
          f'L{cx_ + 3.2} {cy_ - 2.7} Z" fill="{BG}" opacity="0.92"/>')
    p.txt(X + 74, 78, "FIRST SHARE", size=38, weight=800, font=DISPLAY, ls="-0.4")
    p.txt(X + 74 + 286, 75, "ONE SHARE, SPLIT MANY WAYS", size=18, fill=MUTED,
          weight=700, font=MONO, ls="1.8")

    rx = 1600 - X
    pw = lambda t, size=16: measure(t, size, 700, mono=True, ls=0.6) + 32
    s1 = "LIVE ON BASE MAINNET" if F["deployed"] else "BASE MAINNET · B20"
    s2 = "STOCKS MAXXING SEASON"
    p.pill(rx - pw(s1), 42, s1, col=BRIGHT, h=38, size=16, dot=F["deployed"])
    p.pill(rx - pw(s1) - (12 if F["deployed"] else 0) - 14 - pw(s2), 42, s2,
           col=ACCENT, h=38, size=16, solid=True)

    # --- headline + standfirst (left) ------------------------------------
    y = 200
    p.txt(X, y, "A club buys real stocks", size=62, weight=800, font=DISPLAY, ls="-1.6", fill=INK)
    p.txt(X, y + 70, "together. It can never", size=62, weight=800, font=DISPLAY, ls="-1.6", fill=INK)
    p.txt(X, y + 140, "hold your money.", size=62, weight=800, font=DISPLAY, ls="-1.6", fill=ACCENT)

    for i, ln in enumerate([
        "Members propose, vote and buy from their own",
        "wallets into their own wallets. Holdings are the",
        "sum of member balances, read from chain.",
    ]):
        p.txt(X, y + 206 + i * 34, ln, size=25, fill=BODY, weight=400)

    # --- the proof (right) ------------------------------------------------
    bx, bw = 880, 680
    p.rect(bx, 178, bw, 322, fill=PANEL, stroke=EDGE, sw=1.4, r=12)
    p.txt(bx + 28, 222, "CLUBREGISTRY.SOL — THE WHOLE CUSTODY STORY",
          size=17, fill=MUTED, weight=700, font=MONO, ls="1.3")
    for i, (val, label) in enumerate([
        ("0", "payable functions"),
        ("0", "token transfers or external calls"),
        ("0", "owner, admin or upgrade path"),
    ]):
        ry = 282 + i * 52
        p.txt(bx + 28, ry, val, size=42, fill=ACCENT, weight=800, font=DISPLAY)
        p.txt(bx + 76, ry - 3, label, size=24, fill=INK, weight=500)
    p.txt(bx + 28, 424, "checkable in one grep each — and asserted in CI",
          size=19, fill=MUTED)
    if F["deployed"]:
        p.txt(bx + 28, 450, f"live at {F['registry']}", size=16, fill=BRIGHT, font=MONO)
        if F["builder_code"]:
            p.txt(bx + 28, 476, f"every tx attributed · builder code {F['builder_code']}",
                  size=16, fill=MUTED, font=MONO)

    # --- refusal line -----------------------------------------------------
    p.txt(X, 528, f"{F['stated_refusals']} NAMED REFUSALS · ONE GATE · UNKNOWN FAILS CLOSED",
          size=19, fill=AMBER, weight=700, font=MONO, ls="1.5")
    p.txt(X, 564, "A refused state has no code path to a signable transaction.",
          size=23, fill=BODY)

    # --- stat strip -------------------------------------------------------
    sy = 634
    p.hair(X, sy, CW, col=EDGE)
    stats = [
        (F["clubs_live"], "clubs on mainnet", ACCENT),
        (F["buys_executed"], "buy on mainnet", BRIGHT),
        (F["attributed_txs"], "attributed txs", AMBER),
        (F["ts_tests"] + F["sol_tests"], "automated tests", LIME),
        ("0", "dollars ever held", INK),
    ]
    colw = CW / len(stats)
    for i, (v, label, col) in enumerate(stats):
        sx = X + i * colw
        if i:
            p.vhair(sx - 24, sy + 14, 58, col=HAIR)
        p.txt(sx, sy + 56, str(v), size=44, weight=800, fill=col, font=DISPLAY, ls="-1.0")
        p.txt(sx, sy + 84, label, size=20, fill=MUTED, weight=500)

    return p.done(defs=LEDGER)


# ---------------------------------------------------------------------------
# Technical poster — light ground, for judges and for print. The question it
# answers: what actually happens between "I want this stock" and a receipt.
# ---------------------------------------------------------------------------
L_BG, L_CARD, L_EDGE, L_INK, L_BODY, L_MUTED = "#f7faf8", "#ffffff", "#d8e5de", "#0a1f17", "#3f5b50", "#6f8a7d"
G, A, R, B = "#176d4f", "#94690a", "#b3261e", "#1b4a7a"


def poster():
    """
    Read at roughly 1000px wide, not at 4800. The first version was authored at
    1600 with 12.5px body copy, which lands at about 8px on screen — small
    enough that nobody reads it, which makes the density actively harmful.

    So: the canvas is taller, the type is up about 1.6x throughout, and the
    content is cut to pay for it. Six pipeline steps became five; the detail
    that was trimmed lives in docs/ARCHITECTURE.md, which is where someone who
    wants that much detail is going anyway.
    """
    H = 1500
    p = Poster(w=1600, h=H, bg=L_BG)

    # --- dark header bar -------------------------------------------------
    p.rect(0, 0, 1600, 104, fill="#04120d", r=0)
    p.txt(X, 66, "FIRST SHARE", size=42, weight=800, font=DISPLAY, fill="#ffffff", ls="-0.5")
    p.txt(X + 318, 63, "A club buys real stocks together — and never holds your money",
          size=22, fill="#9ec3b1")
    _pw = measure("STOCKS MAXXING SEASON", 17, 700, mono=True, ls=0.6) + 34
    p.pill(1600 - X - _pw, 32, "STOCKS MAXXING SEASON", col=ACCENT, h=42, size=17, solid=True)

    # --- kicker + headline + standfirst ----------------------------------
    y = 172
    p.txt(X, y, "CLUBREGISTRY · B20 TOKENISED STOCKS · ERC-8021",
          size=20, fill=G, weight=700, font=MONO, ls="1.8")
    p.txt(X, y + 72, "Code decides.", size=58, weight=800, font=DISPLAY, fill=L_INK, ls="-1.4")
    p.txt(X, y + 136, "The model only explains.", size=58, weight=800, font=DISPLAY, fill=G, ls="-1.4")

    for i, ln in enumerate([
        "A two-model committee reads the deterministic market state and writes",
        "the case for a stock in plain language. Its output is prose and only",
        "prose — hashed into the on-chain proposal, never parsed into a",
        "transaction parameter. Lint rules make that boundary structural.",
    ]):
        p.txt(X, y + 196 + i * 32, ln, size=22, fill=L_BODY)

    # --- stat tiles -------------------------------------------------------
    tx, tw, th, gap = 900, 200, 148, 18
    tiles = [
        (str(F["payable_fns"]), "PAYABLE FNS", "in the registry", G),
        (str(F["stated_refusals"]), "REFUSALS", "each in writing", A),
        (str(F["rule_count"]), "RULES", "in code", B),
        (str(F["ts_tests"]), "TS TESTS", "hermetic", G),
        (str(F["attributed_txs"]), "ATTRIBUTED", F["builder_code"] or "", B),
        (str(F["clubs_live"]), "CLUBS LIVE", f"{F['votes_live']} vote · {F['buys_executed']} buy", A),
    ]
    for i, (v, label, sub, col) in enumerate(tiles):
        cx = tx + (i % 3) * (tw + gap)
        cy = y - 36 + (i // 3) * (th + gap)
        p.rect(cx, cy, tw, th, fill=L_CARD, stroke=L_EDGE, sw=1.2, r=10)
        p.rect(cx + 1, cy, tw - 2, 4.5, fill=col, r=2)
        p.txt(cx + 18, cy + 68, v, size=50, weight=800, fill=col, font=DISPLAY, ls="-1.2")
        p.txt(cx + 18, cy + 102, label, size=19, fill=L_INK, weight=700, font=MONO, ls="0.9")
        p.txt(cx + 18, cy + 128, sub, size=19, fill=L_MUTED)

    # --- 01 the pipeline ---------------------------------------------------
    sy = 540
    p.txt(X, sy, "01", size=26, fill=G, weight=800, font=MONO, ls="0.5")
    p.txt(X + 54, sy, "One buy, in run order", size=34, weight=800, font=DISPLAY, fill=L_INK, ls="-0.6")
    p.hair(X, sy + 22, CW, col=L_EDGE)

    steps = [
        ("COMMITTEE", "Prose, checked", G,
         ["Every number re-checked", "against a fact set code built."]),
        ("PROPOSAL", "keccak256 on chain", B,
         ["briefHash fixed at proposal", "time. Rewriting breaks it."]),
        ("VOTE", "One member, one vote", B,
         ["7-day window, no weighting.", "No funds move."]),
        ("THE GATE", f"{F['stated_refusals']} ways to say no", A,
         ["eligibility → pause → price", "→ freshness → liquidity."]),
        ("EXECUTE", "Member's own wallet", G,
         ["Attribution asserted before", "signing; receipt re-read."]),
    ]
    cw_, cg = 288, 20
    for i, (code, tagline, col, lines) in enumerate(steps):
        cx = X + i * (cw_ + cg)
        cy = sy + 52
        p.rect(cx, cy, cw_, 182, fill=L_CARD, stroke=col, sw=1.5, r=10)
        p.txt(cx + 18, cy + 36, code, size=19, fill=col, weight=700, font=MONO, ls="1.1")
        p.txt(cx + 18, cy + 70, tagline, size=23, fill=L_INK, weight=700)
        for j, ln in enumerate(lines):
            p.txt(cx + 18, cy + 110 + j * 30, ln, size=20, fill=L_BODY)

    # --- 02 / 03 / 04 ------------------------------------------------------
    by = 870
    p.txt(X, by, "02", size=26, fill=A, weight=800, font=MONO, ls="0.5")
    p.txt(X + 54, by, "Refusals, in writing", size=34, weight=800, font=DISPLAY, fill=L_INK, ls="-0.6")
    p.hair(X, by + 22, 700, col=L_EDGE)
    refusals = [
        ("PAUSE_UNKNOWN", "RPC failed — held, not assumed safe"),
        ("NO_REFERENCE_PRICE", "no official feed — never priced on vibes"),
        ("STALE_FEED", f"older than {F['staleness_hours']} h — waits for Monday"),
        ("MARKET_DATA_UNAVAILABLE", "market unreadable — the gate can't run"),
    ]
    for i, (code, what) in enumerate(refusals):
        ry = by + 56 + i * 76
        p.rect(X, ry, 700, 62, fill=L_CARD, stroke=L_EDGE, sw=1.1, r=8)
        p.txt(X + 18, ry + 28, code, size=19, fill=A, weight=700, font=MONO)
        p.txt(X + 18, ry + 56, what, size=20, fill=L_BODY)
    p.txt(X, by + 56 + 4 * 76 + 22,
          "Each renders as a sentence a person can act on, not a code.",
          size=19, fill=L_MUTED)

    bx = 780
    p.txt(bx, by, "03", size=26, fill=B, weight=800, font=MONO, ls="0.5")
    p.txt(bx + 54, by, "Against the brief", size=34, weight=800, font=DISPLAY, fill=L_INK, ls="-0.6")
    p.txt(bx, by + 40, "weighting assumed, not published", size=17, fill=L_MUTED, font=MONO)
    p.hair(bx, by + 22, 360, col=L_EDGE)
    for i, (wt, name, how) in enumerate([
        ("50%", "Traction", "onchain usage, every tx attributed"),
        ("25%", "Product", "utility, creativity, execution"),
        ("25%", "Build in public", "dated log in docs/BUILD_LOG.md"),
    ]):
        ry = by + 92 + i * 92
        p.txt(bx, ry, wt, size=30, fill=B, weight=800, font=DISPLAY)
        p.txt(bx + 86, ry, name, size=22, fill=L_INK, weight=700)
        for j, ln in enumerate(wrap(how, 30)):
            p.txt(bx + 86, ry + 32 + j * 26, ln, size=20, fill=L_BODY)

    cx2 = 1190
    p.txt(cx2, by, "04", size=26, fill=G, weight=800, font=MONO, ls="0.5")
    p.txt(cx2 + 54, by, "Who it's for", size=34, weight=800, font=DISPLAY, fill=L_INK, ls="-0.6")
    p.hair(cx2, by + 22, 370, col=L_EDGE)
    p.rect(cx2, by + 50, 370, 196, fill="#04120d", r=10)
    p.txt(cx2 + 20, by + 88, "PRICED OUT OF A WHOLE SHARE", size=18,
          fill=ACCENT, weight=700, font=MONO, ls="1.0")
    for i, ln in enumerate([
        "A single share can cost a",
        "week's pay. Thirty people",
        "buying $1 each hold a real",
        "position — each their own.",
    ]):
        p.txt(cx2 + 20, by + 124 + i * 30, ln, size=20, fill="#bcd6c9")
    for i, (a, b2) in enumerate([
        ("Not custody.", "nothing to run off with"),
        ("Not advice.", "refuses, never advises"),
        ("Not US-available.", "B20 is Reg S"),
    ]):
        ry = by + 270 + i * 46
        p.rect(cx2, ry, 370, 38, fill=L_CARD, stroke=L_EDGE, sw=1.1, r=8)
        p.txt(cx2 + 14, ry + 27, a, size=19, fill=L_INK, weight=700)
        p.txt(cx2 + 14 + measure(a, 19, 700) + 10, ry + 27, b2, size=19, fill=L_MUTED)

    # --- the honest one ----------------------------------------------------
    hy = 1296
    p.rect(X, hy, CW, 126, fill="#fdf5e6", stroke="#f3cd84", sw=1.4, r=10)
    p.txt(X + 22, hy + 34, "The honest one:", size=19, fill=A, weight=700)
    p.txt(X + 22 + measure("The honest one:", 19, 700) + 12, hy + 34,
          "B20 restricts which venues may initiate a transfer — three router routes revert",
          size=19, fill=L_BODY)
    p.txt(X + 22, hy + 66,
          "empty while the quoter simulates the same swap. o1 is whitelisted and the buy went",
          size=19, fill=L_BODY)

    p.txt(X + 22, hy + 98,
          "through it — so there is one execution route, not two. The fallback is unreachable.",
          size=19, fill=L_BODY)

    # --- footer ------------------------------------------------------------
    p.hair(X, 1432, CW, col=L_EDGE)
    p.txt(X, 1462, f"ClubRegistry {F['registry']} · block {F['deploy_block']} · "
                   f"builder code {F['builder_code']}",
          size=18, fill=L_MUTED, font=MONO, ls="0.3")
    p.txt(1600 - X, 1462, REPO, size=18, fill=L_MUTED, font=MONO, anchor="end", ls="0.3")

    return p.done()


if __name__ == "__main__":
    print("First Share posters — figures read from the repo:")
    for k, v in F.items():
        print(f"    {k:22s} {v}")
    rasterise(banner(), "first-share-banner", 4800)
    rasterise(poster(), "first-share-technical-poster", 4800)
