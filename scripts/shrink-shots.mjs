#!/usr/bin/env node
/**
 * Four screenshots are committed and embedded in the README; the rest are
 * local QA only. The shoot harness writes 2560px masters, which are displayed
 * at 820px — so the committed copies are capped at 1640px (2x display): sharp
 * on a retina screen, a fraction of the bytes. Run before committing.
 */
import { execFileSync } from "node:child_process";
const SHOTS = ["club", "home", "stack", "records"];
const py = `
import cv2
for n in ${JSON.stringify(SHOTS)}:
    f = f"docs/screenshots/{n}-desktop.png"
    im = cv2.imread(f)
    if im is None: continue
    h, w = im.shape[:2]
    if w <= 1640: print(f"{n}: already {w}px"); continue
    out = cv2.resize(im, (1640, int(h * 1640 / w)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f, out, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print(f"{n}: {w}px -> 1640px")
`;
execFileSync("python3", ["-c", py], { stdio: "inherit" });
