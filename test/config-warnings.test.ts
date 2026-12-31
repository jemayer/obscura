import { describe, expect, it } from 'vitest';
import { siteConfigWarnings } from '../src/config-warnings.js';
import { renderMessage } from '../src/messages.js';
import { parseYamlFile } from '../src/yaml-errors.js';

// Settings that have no effect are said, not ignored (obscura-06x4)

const warnings = (yaml: string): string[] =>
  siteConfigWarnings(parseYamlFile(yaml, 'site.yaml')).map(renderMessage);

const FIELDS =
  'date, camera, lens, settings, location, tags, photographer, license';

describe('siteConfigWarnings', () => {
  it('is silent for every known setting, set or empty', () => {
    expect(
      warnings(`
base_url: https://example.com
title: T
subtitle:
description:
theme: editorial
language: de
recent_shots_count: 5
hero_image: a/b
license: CC0-1.0
default_photographer: P
read_gps_from_files: true
gallery_default_layout: grid
photo_display_fields: [exif, tags]
lightbox_display_fields: [-license]
navigation: []
social_links:
images:
  breakpoints: [400]
  webp_quality: 80
  max_dimension: 2000
allow_config_edits: false
`),
    ).toEqual([]);
    expect(warnings('')).toEqual([]);
  });

  it('suggests the setting a misspelled name was meant to be', () => {
    expect(warnings('recent_shot_count: 5\nimages:\n  quality: 1\n')).toEqual([
      '⚠ site/config/site.yaml: unknown setting "recent_shot_count" has no effect.\n' +
        '  Did you mean "recent_shots_count"?',
      '⚠ site/config/site.yaml: unknown setting "images.quality" has no effect.\n' +
        '  All settings are listed in docs/configuration.md.',
    ]);
  });

  it('names an unknown gallery layout and the known ones', () => {
    expect(warnings('gallery_default_layout: gird\n')).toEqual([
      '⚠ site/config/site.yaml: gallery_default_layout "gird" is unknown, masonry is used.\n' +
        '  Write masonry or grid.',
    ]);
  });

  it('says when hero_image is a number (obscura-vurt)', () => {
    expect(warnings('hero_image: 48\n')).toEqual([
      '⚠ site/config/site.yaml: hero_image "48" is not a text and has no effect.\n' +
        '  Write it as "gallery-slug/photo-slug", in quotes.',
    ]);
    expect(warnings('hero_image:\n')).toEqual([]);
  });

  it('checks a list of hero images (obscura-ymqx)', () => {
    expect(warnings('hero_image: [a/b, a/c]\n')).toEqual([]);
    expect(warnings('hero_image: [a/b]\n')).toEqual([]);
    expect(warnings('hero_image: [48, a/b, a/c]\n')).toEqual([
      '⚠ site/config/site.yaml: hero_image "48" is not a text and has no effect.\n' +
        '  Write it as "gallery-slug/photo-slug", in quotes.',
    ]);
    expect(warnings('hero_image:\n  - a/b\n  -\n')).toEqual([
      '⚠ site/config/site.yaml: hero_image has an empty entry, which has no effect.\n' +
        '  Name a photo there, or remove the line.',
    ]);
    expect(warnings('hero_image: [a/b, a/c, a/d]\n')).toEqual([
      '⚠ site/config/site.yaml: hero_image lists 3 photos, only the first 2 are used.\n' +
        '  Name the main photo and one to stand beside it.',
    ]);
  });

  it.each(['yes', '"true"', '1', ''])(
    'says that read_gps_from_files: %s counts as false',
    (value) => {
      const shown = value.replaceAll('"', '');
      expect(warnings(`read_gps_from_files: ${value}\n`)).toEqual([
        `⚠ site/config/site.yaml: read_gps_from_files "${shown}" counts as false.\n` +
          '  GPS coordinates are not read from photos. Write true to read them, or false.',
      ]);
    },
  );

  it('names unknown display fields and the known ones', () => {
    expect(
      warnings(
        'photo_display_fields: [date, lense, foo]\nlightbox_display_fields: [-tag]\n',
      ),
    ).toEqual([
      '⚠ site/config/site.yaml: photo_display_fields has unknown names: "lense", "foo".\n' +
        `  Known names: ${FIELDS}, and exif for the first four.`,
      '⚠ site/config/site.yaml: lightbox_display_fields has an unknown name: "-tag".\n' +
        `  Known names: ${FIELDS}, and exif for the first four.`,
    ]);
  });

  it('says that exif cannot be excluded as one', () => {
    expect(warnings('photo_display_fields: [-exif]\n')).toEqual([
      '⚠ site/config/site.yaml: photo_display_fields has an unknown name: "-exif".\n' +
        '  To leave these out, write -date, -camera, -lens and -settings.',
    ]);
  });

  it.each([
    'photo_display_fields',
    'lightbox_display_fields',
    'navigation',
    'social_links',
  ])('says when %s is not a list', (name) => {
    expect(warnings(`${name}: date\n`)).toEqual([
      `⚠ site/config/site.yaml: ${name} is not a list and has no effect.\n` +
        '  docs/configuration.md shows how to write it.',
    ]);
  });

  it('says which social links are left out, and why', () => {
    expect(
      warnings(`
social_links:
  - platform: twitter
    url: https://example.com
  - platform: bluesky
  - url: https://example.com
  - platform: github
    url: https://github.com/x
`),
    ).toEqual([
      '⚠ site/config/site.yaml: social link 1 is left out: unknown platform "twitter".\n' +
        '  Known platforms: 500px, bluesky, flickr, github, glass, instagram, mastodon, obscura, pixelfed.',
      '⚠ site/config/site.yaml: social link 2 is left out: it has no url.\n' +
        '  Every link needs a platform and a url.',
      '⚠ site/config/site.yaml: social link 3 is left out: it has no platform.\n' +
        '  Every link needs a platform and a url.',
    ]);
  });

  it('says which menu entries are left out, and why', () => {
    expect(
      warnings(`
navigation:
  - label: Blog
    url: blog
  - title: Tags
    url: tags
  - label: About
`),
    ).toEqual([
      '⚠ site/config/site.yaml: menu entry 2 is left out: it has no label.\n' +
        '  Every entry in navigation needs a label and a url.',
      '⚠ site/config/site.yaml: menu entry 3 is left out: it has no url.\n' +
        '  Every entry in navigation needs a label and a url.',
    ]);
  });
});
