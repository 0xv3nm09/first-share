"use client";

// The Inspector (dashboard spec §9, cut to three tabs per doc 10): one drawer —
// bottom sheet on mobile, right drawer on desktop — opened from a single ⌃
// affordance at the end of each ledger row. It renders a prebuilt Evidence
// bundle (Calls · Derivation · Proof); no client-side fetching, so FR-12
// keeps holding: the drawer is a pure function of server-assembled facts.
//
// UX rules from doc 11: the affordance is visible without hover (touch users),
// Esc closes, and this drawer is the ONE motion moment in the product.
import { useEffect, useRef, useState } from "react";
import type { Evidence } from "@/core/types";
import styles from "../page.module.css";

export function InspectorTrigger({ evidence, label }: { evidence: Evidence; label: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"calls" | "derivation" | "proofs">("calls");
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={styles.inspectorTrigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Inspect ${label}`}
        onClick={() => setOpen(true)}
      >
        ⌃
      </button>
      {open && (
        <div className={styles.inspectorOverlay} onClick={() => setOpen(false)}>
          <div
            className={styles.inspectorPanel}
            role="dialog"
            aria-modal="true"
            aria-label={`Inspector — ${evidence.subject}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.inspectorHead}>
              <span className={styles.inspectorSubject}>{evidence.subject}</span>
              <button
                ref={closeRef}
                type="button"
                className={styles.inspectorClose}
                aria-label="Close inspector"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </div>
            <div role="tablist" aria-label="Evidence tabs" className={styles.inspectorTabs}>
              {(["calls", "derivation", "proofs"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  className={tab === t ? styles.inspectorTabActive : styles.inspectorTab}
                  onClick={() => setTab(t)}
                >
                  {t === "calls" ? "Calls" : t === "derivation" ? "Derivation" : "Proof"}
                </button>
              ))}
            </div>

            <div className={styles.inspectorBody}>
              {tab === "calls" &&
                evidence.calls.map((c, i) => (
                  <div key={i} className={styles.inspectorRow}>
                    <div className={styles.inspectorApi}>{c.api}</div>
                    <div className={`${styles.inspectorMono} ${styles.hash}`}>{c.endpoint}</div>
                    <div className={styles.inspectorDetail}>{c.detail}</div>
                    {c.link && (
                      <a href={c.link} target="_blank" rel="noreferrer" className={styles.verifyLink}>
                        verify ↗
                      </a>
                    )}
                  </div>
                ))}

              {tab === "derivation" &&
                evidence.derivation.map((d, i) => (
                  <div key={i} className={styles.inspectorRow}>
                    <div className={styles.inspectorLabel}>{d.label}</div>
                    <div className={`${styles.inspectorMono} ${styles.num} ${styles.hash}`}>{d.value}</div>
                  </div>
                ))}

              {tab === "proofs" &&
                evidence.proofs.map((pr, i) => (
                  <div key={i} className={styles.inspectorRow}>
                    <div className={styles.inspectorLabel}>{pr.label}</div>
                    {pr.link ? (
                      <a href={pr.link} target="_blank" rel="noreferrer" className={`${styles.inspectorMono} ${styles.hash} ${styles.verifyLink}`}>
                        {pr.value} ↗
                      </a>
                    ) : (
                      <div className={`${styles.inspectorMono} ${styles.hash}`}>{pr.value}</div>
                    )}
                    {pr.note && <div className={styles.inspectorDetail}>{pr.note}</div>}
                  </div>
                ))}

              <p className={styles.inspectorFoot}>
                Every value here was produced by the deterministic core and rendered as-is — no
                model output reaches a transaction or a fact (FR-12).
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
