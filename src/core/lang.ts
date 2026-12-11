// Language resolver. Deterministic, no model, no network. The product ships a
// single language; this module stays because `lang` is part of the on-chain
// club record and of the rendered brief, and because a ?lang= that names an
// unsupported tag must resolve predictably rather than throw.

export const DEFAULT_LANG = "en" as const;
export const SUPPORTED = ["en"] as const;
export type Lang = (typeof SUPPORTED)[number];

export const NATIVE_NAME: Record<Lang, string> = {
  en: "English",
};

export function isSupported(x: string | null | undefined): x is Lang {
  return !!x && (SUPPORTED as readonly string[]).includes(x);
}

/**
 * Resolution order, most explicit first: an explicit ?lang=, then a saved
 * choice, then DEFAULT_LANG. Never the club's own tag and never
 * Accept-Language — a shared link must render identically for everyone.
 */
export function resolveLang(input: { query?: string | null; saved?: string | null }): Lang {
  if (isSupported(input.query)) return input.query;
  if (isSupported(input.saved)) return input.saved;
  return DEFAULT_LANG;
}

