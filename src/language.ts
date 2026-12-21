/**
 * Site language tags (BCP 47): checked against what the runtime's ICU data
 * knows, so a typo like `xx` or `de-XX` fails instead of reaching `<html lang>`.
 */

export const DEFAULT_LANGUAGE = 'en';

export type LanguageCheck =
  | { readonly ok: true; readonly tag: string }
  | { readonly ok: false; readonly reason: 'malformed' | 'unknown' };

const languageNames = new Intl.DisplayNames(['en'], {
  type: 'language',
  fallback: 'none',
});

/**
 * The tag in canonical form (`de-ch` → `de-CH`), or why it can't be used:
 * `malformed` when it isn't a language tag at all (`de_DE`), `unknown` when it
 * is well-formed but names no known language, script or region (`xx`, `de-XX`).
 */
export function checkLanguage(value: string): LanguageCheck {
  let canonical: string | undefined;
  try {
    [canonical] = Intl.getCanonicalLocales(value.trim());
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (canonical === undefined) return { ok: false, reason: 'malformed' };
  if (languageNames.of(canonical) === undefined) {
    return { ok: false, reason: 'unknown' };
  }
  return { ok: true, tag: canonical };
}
