/** `hero_image` in site.yaml: one photo, or a list of two. */

/** The main photo, and one a theme can show beside it. */
export const MAX_HERO_IMAGES = 2;

export function isHeroReference(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * The value from site.yaml, reduced to what can be used: a list of one becomes
 * that photo. siteConfigWarnings() reports what is left out here.
 */
export function parseHeroImage(
  raw: unknown,
): string | readonly string[] | undefined {
  if (!Array.isArray(raw)) return isHeroReference(raw) ? raw : undefined;
  const references = raw.filter(isHeroReference).slice(0, MAX_HERO_IMAGES);
  return references.length > 1 ? references : references[0];
}

/** The configured photos, the main one first; empty when none is set. */
export function heroImages(
  value: string | readonly string[] | undefined,
): readonly string[] {
  if (value === undefined) return [];
  return typeof value === 'string' ? [value] : value;
}
