"use client";

// Language toggle (09 guide §5) — a two-item segmented control, never a
// dropdown. Labels in their own language; aria-pressed, not aria-selected;
// hidden entirely when there is no alternate. Persists to localStorage and to
// the URL so a shared link renders the same for everyone (T-L8).
import { NATIVE_NAME, type Lang } from "@/core/lang";
import styles from "../page.module.css";

export function LangToggle({
  current,
  alternate,
}: {
  current: Lang;
  alternate: Lang | null;
}) {
  if (!alternate) return null;
  function set(lang: Lang) {
    try {
      localStorage.setItem("first-share.lang", lang);
    } catch {
      // private mode — the URL param still carries it
    }
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    window.location.assign(url.toString());
  }
  return (
    <div role="group" aria-label="Language" className={styles.langToggle}>
      <button
        lang="en"
        aria-pressed={current === "en"}
        className={current === "en" ? styles.langBtnActive : styles.langBtn}
        onClick={() => set("en")}
      >
        {NATIVE_NAME.en}
      </button>
      <button
        lang={alternate}
        aria-pressed={current === alternate}
        className={current === alternate ? styles.langBtnActive : styles.langBtn}
        onClick={() => set(alternate)}
      >
        {NATIVE_NAME[alternate]}
      </button>
    </div>
  );
}
