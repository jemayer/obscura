// ---------------------------------------------------------------------------
// Site Configuration
// ---------------------------------------------------------------------------

export interface ImageConfig {
  readonly breakpoints: readonly number[];
  readonly webp_quality: number;
  /**
   * Upper bound on the longest side of any generated variant, in pixels.
   * Sources larger than this are scaled down before breakpoints are applied;
   * smaller sources are never enlarged.
   */
  readonly max_dimension: number;
}

/**
 * Valid display-field names for photo pages and lightbox overlays.
 * - date: capture date
 * - camera: camera model
 * - lens: lens model
 * - settings: focal length, aperture, ISO, shutter speed
 * - location: location name
 * - tags: tag list (photo page only)
 * - photographer: photographer name
 * - license: license badge
 *
 * In config YAML, "exif" is accepted as a shorthand alias that expands to
 * date + camera + lens + settings.
 */
export type DisplayField =
  | 'date'
  | 'camera'
  | 'lens'
  | 'settings'
  | 'location'
  | 'tags'
  | 'photographer'
  | 'license';

/** The sub-fields that the "exif" alias expands to. */
export const EXIF_SUB_FIELDS: readonly DisplayField[] = [
  'date',
  'camera',
  'lens',
  'settings',
] as const;

export const ALL_DISPLAY_FIELDS: readonly DisplayField[] = [
  'date',
  'camera',
  'lens',
  'settings',
  'location',
  'tags',
  'photographer',
  'license',
] as const;

export type GalleryLayout = 'grid' | 'masonry';

/** The platforms Obscura has an icon for. */
export const SOCIAL_PLATFORMS = [
  '500px',
  'bluesky',
  'flickr',
  'github',
  'glass',
  'instagram',
  'mastodon',
  'obscura',
  'pixelfed',
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export interface SocialLink {
  readonly platform: SocialPlatform;
  readonly url: string;
}

export interface SiteConfig {
  readonly base_url: string;
  readonly base_path: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly subtitle?: string | undefined;
  readonly theme: string;
  /**
   * The site's language as a BCP 47 tag in canonical form (`en`, `de`,
   * `de-CH`). Themes write it into `<html lang>` and the feed. Default `en`.
   */
  readonly language: string;
  readonly recent_shots_count: number;
  readonly images: ImageConfig;
  readonly license: string;
  readonly gallery_default_layout: GalleryLayout;
  readonly social_links: readonly SocialLink[];
  readonly photo_display_fields: readonly DisplayField[];
  readonly lightbox_display_fields: readonly DisplayField[];
  /** Default photographer name for all photos (can be overridden per-photo in sidecar YAML). */
  readonly default_photographer?: string | undefined;
  /**
   * Whether new sidecars get the GPS coordinates of the photo (ADR-024).
   * Default false, also when it isn't `true` or `false`.
   */
  readonly read_gps_from_files: boolean;
  /**
   * The homepage's main photo as "gallery-slug/photo-slug", or a list of two:
   * the main one and one to stand beside it. Read it with heroImages().
   */
  readonly hero_image?: string | readonly string[] | undefined;
  /** Optional custom navigation menu items */
  readonly navigation?: readonly NavItem[] | undefined;
  /**
   * Whether tools may change anything below site/config/ (ADR-022).
   * Default true; false when allow_config_edits is false or unreadable.
   */
  readonly allow_config_edits: boolean;
}

// ---------------------------------------------------------------------------
// Gallery Configuration
// ---------------------------------------------------------------------------

export interface GalleryEntry {
  readonly slug: string;
  readonly title: string;
  readonly description?: string;
  readonly listed: boolean;
  readonly layout?: GalleryLayout | undefined;
}

export interface GalleryConfig {
  readonly galleries: readonly GalleryEntry[];
}

// ---------------------------------------------------------------------------
// Licensing
// ---------------------------------------------------------------------------

export const KNOWN_LICENSE_TYPES = [
  'all-rights-reserved',
  'CC-BY-4.0',
  'CC-BY-SA-4.0',
  'CC-BY-NC-4.0',
  'CC-BY-NC-SA-4.0',
  'CC-BY-ND-4.0',
  'CC-BY-NC-ND-4.0',
  'CC0-1.0',
] as const;

export type KnownLicenseType = (typeof KNOWN_LICENSE_TYPES)[number];

/** Maps known CC license types to their deed URLs. */
export const LICENSE_URLS: Readonly<Record<string, string>> = {
  'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC-BY-SA-4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC-BY-NC-4.0': 'https://creativecommons.org/licenses/by-nc/4.0/',
  'CC-BY-NC-SA-4.0': 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  'CC-BY-ND-4.0': 'https://creativecommons.org/licenses/by-nd/4.0/',
  'CC-BY-NC-ND-4.0': 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
  'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};

/** Maps known license type identifiers to human-readable short labels. */
export const LICENSE_LABELS: Readonly<Record<string, string>> = {
  'all-rights-reserved': '\u00A9 All Rights Reserved',
  'CC-BY-4.0': 'CC BY 4.0',
  'CC-BY-SA-4.0': 'CC BY-SA 4.0',
  'CC-BY-NC-4.0': 'CC BY-NC 4.0',
  'CC-BY-NC-SA-4.0': 'CC BY-NC-SA 4.0',
  'CC-BY-ND-4.0': 'CC BY-ND 4.0',
  'CC-BY-NC-ND-4.0': 'CC BY-NC-ND 4.0',
  'CC0-1.0': 'CC0 1.0',
};

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

export interface NavItem {
  readonly label: string;
  readonly url: string;
}

export interface ResolvedNavItem {
  readonly label: string;
  readonly href: string;
  readonly navKey: string | null;
  readonly external: boolean;
}

// ---------------------------------------------------------------------------
// Photo
// ---------------------------------------------------------------------------

export interface ExifData {
  readonly date?: Date;
  readonly camera?: string;
  readonly lens?: string;
  readonly focal_length?: number;
  readonly iso?: number;
  readonly aperture?: number;
  readonly shutter_speed?: string;
  readonly gps_lat?: number;
  readonly gps_lon?: number;
  readonly photographer?: string;
}

export interface PhotoMetadata {
  readonly title: string;
  readonly date?: Date;
  readonly camera?: string;
  readonly lens?: string;
  readonly focal_length?: number;
  readonly iso?: number;
  readonly aperture?: number;
  readonly shutter_speed?: string;
  readonly gps_lat?: number;
  readonly gps_lon?: number;
  readonly location: string;
  readonly caption: string;
  readonly tags: readonly string[];
  readonly license: string;
  readonly photographer: string;
  /**
   * `false` when the sidecar says `listed: false`: the photo's page is built,
   * but the photo is in no list (obscura-cgf1). Absent means listed.
   */
  readonly listed?: false;
}

export interface ImageVariant {
  readonly width: number;
  readonly height: number;
  readonly path: string;
}

export interface Photo {
  readonly slug: string;
  readonly gallerySlug: string;
  readonly sourcePath: string;
  readonly metadata: PhotoMetadata;
  readonly variants: readonly ImageVariant[];
  readonly thumbnailPath: string;
}

// ---------------------------------------------------------------------------
// Gallery (assembled)
// ---------------------------------------------------------------------------

export interface Gallery {
  readonly slug: string;
  readonly title: string;
  readonly description?: string;
  readonly listed: boolean;
  readonly layout?: GalleryLayout | undefined;
  /** The photos the gallery shows: every list reads these. */
  readonly photos: readonly Photo[];
  /**
   * Photos with `listed: false` in their sidecar: their pages are built, but
   * they are in no list (obscura-cgf1). Absent means none.
   */
  readonly hiddenPhotos?: readonly Photo[];
  /** Rendered HTML from an optional index.md in the gallery folder. */
  readonly renderedContent?: string | undefined;
}

// ---------------------------------------------------------------------------
// Blog Post
// ---------------------------------------------------------------------------

export interface BlogPostFrontmatter {
  readonly title: string;
  readonly date: Date;
  readonly tags: readonly string[];
  readonly summary?: string;
}

export interface BlogPost {
  readonly slug: string;
  readonly frontmatter: BlogPostFrontmatter;
  readonly content: string;
  /** The first 50 words as plain text; empty for a post of only photos. */
  readonly excerpt: string;
  readonly renderedContent: string;
  readonly referencedPhotos: readonly string[];
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export interface PageFrontmatter {
  readonly title: string;
}

export interface Page {
  readonly slug: string;
  readonly frontmatter: PageFrontmatter;
  readonly content: string;
  readonly renderedContent: string;
}

// ---------------------------------------------------------------------------
// Tag Page
// ---------------------------------------------------------------------------

export interface TagPage {
  readonly tag: string;
  readonly slug: string;
  readonly photos: readonly {
    readonly photo: Photo;
    readonly gallery: Gallery;
  }[];
}

// ---------------------------------------------------------------------------
// Location Page
// ---------------------------------------------------------------------------

export interface LocationPage {
  readonly location: string;
  readonly slug: string;
  readonly photos: readonly {
    readonly photo: Photo;
    readonly gallery: Gallery;
  }[];
}

// ---------------------------------------------------------------------------
// Cross-Reference Graph
// ---------------------------------------------------------------------------

export interface CrossReferenceGraph {
  /** Map from photo slug to the slugs of posts that reference it */
  readonly photoToPostSlugs: ReadonlyMap<string, readonly string[]>;
}

// ---------------------------------------------------------------------------
// Build Context — assembled data passed to the rendering stage
// ---------------------------------------------------------------------------

export interface BuildContext {
  readonly siteConfig: SiteConfig;
  readonly galleries: readonly Gallery[];
  readonly posts: readonly BlogPost[];
  readonly pages: readonly Page[];
  readonly crossReferences: CrossReferenceGraph;
  readonly tagPages: readonly TagPage[];
  readonly locationPages: readonly LocationPage[];
  /** Rendered HTML from content/pages/index.md, if present */
  readonly homepageContent?: string | undefined;
  /** Rendered HTML from content/photos/index.md, if present */
  readonly galleryIndexContent?: string | undefined;
}
