// Language resolver — stocksmaxxing-09 guide §1. Deterministic, no model, no
// network. English is what a stranger sees; the toggle is a capability demo.
// Deliberately NOT falling back to the club's language or Accept-Language.

export const DEFAULT_LANG = "en" as const;
export const SUPPORTED = ["en", "ur"] as const;
export type Lang = (typeof SUPPORTED)[number];

export const NATIVE_NAME: Record<Lang, string> = {
  en: "English",
  ur: "اردو",
};

export function isSupported(x: string | null | undefined): x is Lang {
  return !!x && (SUPPORTED as readonly string[]).includes(x);
}

/**
 * Resolution order, most explicit first:
 *   1. ?lang= in the URL — shareable; a shared link renders the same for everyone
 *   2. the viewer's saved choice
 *   3. DEFAULT_LANG — never the club's lang, never Accept-Language
 */
export function resolveLang(input: { query?: string | null; saved?: string | null }): Lang {
  if (isSupported(input.query)) return input.query;
  if (isSupported(input.saved)) return input.saved;
  return DEFAULT_LANG;
}

/** The club's own language, offered as the toggle's second option when it differs. */
export function alternateFor(clubLang: string, current: Lang): Lang | null {
  if (isSupported(clubLang) && clubLang !== current) return clubLang;
  return current === "en" ? null : "en";
}
