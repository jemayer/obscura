import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve } from 'node:path';
import {
  rm,
  readFile,
  mkdtemp,
  symlink,
  readdir,
  mkdir,
  writeFile,
  copyFile,
} from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { parse as parseYaml } from 'yaml';
import { build } from '../../src/build.js';
import { fetchText } from '../../src/recover/fetch.js';
import { identifyFromHtml } from '../../src/recover/identify.js';
import { categoriseSitemap } from '../../src/recover/sitemap.js';
import { parseHomepage } from '../../src/recover/parse-site.js';
import {
  parseGalleryContent,
  parseGalleryPage,
  parseGalleryIndex,
  withoutDefaultLayout,
} from '../../src/recover/parse-gallery.js';
import { parsePhotoPage } from '../../src/recover/parse-photo.js';
import { gallerySlugsFromPhotoUrls } from '../../src/recover/sitemap.js';
import { photoUrlsToRecover } from '../../src/recover/photo-shortcodes.js';
import { recoverUnlistedGallery } from '../../src/recover/unlisted-gallery.js';
import {
  writeSiteConfig,
  writeGalleriesConfig,
  writeSidecar,
} from '../../src/recover/write.js';
import { hoistCommonFields } from '../../src/recover/hoist.js';
import { downloadImage } from '../../src/recover/download-image.js';
import type { GalleryEntry } from '../../src/types.js';

import {
  builtinThemes,
  buildFixtureWithTheme,
  removeWorkDir,
  themeDir,
} from '../helpers/themes.js';

/** Themes with a layout of their own: they don't write the setting down. */
const THEMES_WITHOUT_LAYOUTS: readonly string[] = ['boutique', 'newspaper'];

const FIXTURE_DIR = resolve(import.meta.dirname, '..', 'fixtures', 'site');

describe.each(builtinThemes())('site recovery round-trip (%s)', (theme) => {
  let buildDir: string;
  let recoverDir: string;
  let server: Server;
  let baseUrl: string;
  let originalBuild: Awaited<ReturnType<typeof build>>;

  beforeAll(async () => {
    recoverDir = await mkdtemp(resolve(tmpdir(), 'obscura-rt-recover-'));
    const fixture = await buildFixtureWithTheme(theme, {
      siteYaml: {
        language: 'de',
        default_photographer: 'Jane Roe',
        gallery_default_layout: 'grid',
      },
      // A hidden photo isn't in the sitemap; recovery finds it through the
      // post that embeds it and restores listed: false (obscura-cgf1)
      prepare: async (workDir) => {
        const galleriesYaml = resolve(workDir, 'site/config/galleries.yaml');
        await writeFile(
          galleriesYaml,
          (await readFile(galleriesYaml, 'utf-8')).replace(
            'title: Test Gallery\n',
            'title: Test Gallery\n    layout: masonry\n',
          ),
        );
        const gallery = resolve(workDir, 'site/content/photos/test-gallery');
        await copyFile(
          resolve(gallery, 'test-photo.jpg'),
          resolve(gallery, 'hidden-photo.jpg'),
        );
        await writeFile(
          resolve(gallery, 'hidden-photo.yaml'),
          'title: Hidden Photo\ndate: 2024-06-16\ntags:\n  - private-client\nphotographer: John Doe\nlisted: false\n',
        );
        // And one that only the gallery's own text embeds (obscura-xrzq)
        await copyFile(
          resolve(gallery, 'test-photo.jpg'),
          resolve(gallery, 'text-photo.jpg'),
        );
        await writeFile(
          resolve(gallery, 'text-photo.yaml'),
          'title: Text Photo\ndate: 2024-06-17\nlisted: false\n',
        );
        await writeFile(
          resolve(gallery, 'index.md'),
          'About these.\n\n{{< photo "text-photo" >}}\n',
        );
        await writeFile(
          resolve(workDir, 'site/content/posts/with-hidden.md'),
          '---\ntitle: With Hidden\ndate: 2024-07-04\ntags: []\n---\n\n{{< photo "test-gallery/hidden-photo" >}}\n',
        );
      },
    });
    buildDir = fixture.workDir;
    originalBuild = fixture.result;

    const distDir = resolve(buildDir, 'dist');
    server = createServer((req, res) => {
      const url = req.url ?? '/';
      let filepath = resolve(distDir, '.' + url.replace(/\?.*/u, ''));
      if (existsSync(filepath) && statSync(filepath).isDirectory()) {
        filepath = resolve(filepath, 'index.html');
      }
      if (!existsSync(filepath)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const ext = filepath.slice(filepath.lastIndexOf('.'));
      const types: Record<string, string> = {
        '.html': 'text/html',
        '.xml': 'application/xml',
        '.jpg': 'image/jpeg',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
        '.css': 'text/css',
        '.js': 'text/javascript',
      };
      res.writeHead(200, {
        'content-type': types[ext] ?? 'application/octet-stream',
      });
      createReadStream(filepath).pipe(res);
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const addr = server.address();
    if (typeof addr === 'string' || addr === null) throw new Error('bad addr');
    baseUrl = `http://127.0.0.1:${String(addr.port)}`;
  }, 60_000);

  afterAll(async () => {
    await new Promise<void>((r) =>
      server.close(() => {
        r();
      }),
    );
    await removeWorkDir(buildDir);
    await rm(recoverDir, { recursive: true, force: true });
  });

  describe('recovery', () => {
    it('identifies, categorises sitemap, parses pages, and writes a buildable project', async () => {
      // Identify
      const landing = await fetchText(`${baseUrl}/`);
      const id = identifyFromHtml(landing);
      expect(id.theme).toBe(theme);
      expect(id.version).not.toBeNull();

      // Parse homepage. og:url reflects fixture's https://test.example.com,
      // but we need to fetch against the local server.
      const homepage = parseHomepage(landing, id.theme);
      const siteCfg = { ...homepage.value, base_url: baseUrl };

      // Sitemap
      const sitemap = await fetchText(`${baseUrl}/sitemap.xml`);
      // Replace the fixture's base_url with the test server's so categorise can match
      const localSitemap = sitemap.replaceAll(
        'https://test.example.com',
        baseUrl,
      );
      const urls = categoriseSitemap(localSitemap, baseUrl);
      expect(urls.photos.length).toBeGreaterThan(0);
      expect(urls.galleries.length).toBeGreaterThan(0);

      // Listed-gallery discovery
      const listedSlugs = urls.galleryIndex
        ? parseGalleryIndex(await fetchText(urls.galleryIndex), baseUrl)
        : new Set<string>();

      // Galleries (mirrors orchestrator: parse the sitemap's gallery pages, then fetch unlisted ones)
      const galleries: GalleryEntry[] = [];
      const parsedSlugs = new Set<string>();
      for (const u of urls.galleries) {
        const parsed = parseGalleryPage(await fetchText(u), u, listedSlugs);
        galleries.push(parsed.value.entry);
        parsedSlugs.add(parsed.value.entry.slug);
      }
      // Photos linked from any text (mirrors orchestrator)
      const pages: [string, string][] = [[`${baseUrl}/`, landing]];
      for (const u of [...urls.posts, ...urls.pages, ...urls.galleries]) {
        pages.push([u, await fetchText(u)]);
      }
      const photoUrls = photoUrlsToRecover({
        baseUrl,
        sitemapPhotos: urls.photos,
        pages,
        heroImage: siteCfg.hero_image,
      });
      // An unlisted gallery's photos are in the sitemap; a hidden photo
      // only comes from the post that embeds it
      expect(urls.photos.some((u) => u.includes('post-asset-01'))).toBe(true);
      expect(urls.photos.some((u) => u.includes('hidden-photo'))).toBe(false);
      expect(photoUrls.some((u) => u.includes('hidden-photo'))).toBe(true);
      expect(photoUrls.some((u) => u.includes('text-photo'))).toBe(true);
      const galleryUrl = urls.galleries.find((u) => u.includes('test-gallery'));
      expect(
        parseGalleryContent(await fetchText(galleryUrl ?? ''))?.markdownBody,
      ).toContain('{{< photo "test-gallery/text-photo" >}}');

      // An unlisted gallery comes back from its own page (mirrors orchestrator)
      const allGallerySlugs = gallerySlugsFromPhotoUrls(photoUrls, baseUrl);
      for (const slug of allGallerySlugs) {
        if (parsedSlugs.has(slug)) continue;
        const recovered = await recoverUnlistedGallery(
          slug,
          baseUrl,
          listedSlugs,
          fetchText,
        );
        expect(recovered.warnings).toEqual([]);
        galleries.push(recovered.entry);
      }
      // Its index.md is shown instead of the description, which comes back
      // all the same (obscura-fl96)
      expect(galleries.find((g) => g.slug === 'test-gallery')).toMatchObject({
        description: 'A gallery for testing',
      });
      expect(galleries.find((g) => g.slug === 'post-assets')).toMatchObject({
        title: 'Post Assets',
        listed: false,
      });

      // Photos
      const photos = [];
      for (const u of photoUrls) {
        photos.push(parsePhotoPage(await fetchText(u), u).value);
      }
      const hoist = hoistCommonFields(
        photos.map((p) => p.metadata),
        siteCfg.default_photographer,
      );
      for (const [i, photo] of photos.entries()) {
        const { gallerySlug, photoSlug, imageUrl, imageExt } = photo;
        await writeSidecar(
          recoverDir,
          gallerySlug,
          photoSlug,
          hoist.strippedMetadata[i] ?? {},
        );
        if (imageUrl && imageExt) {
          await downloadImage(
            imageUrl,
            resolve(
              recoverDir,
              'site',
              'content',
              'photos',
              gallerySlug,
              `${photoSlug}${imageExt}`,
            ),
          );
        }
      }

      // Site & galleries config
      await writeSiteConfig(recoverDir, siteCfg);
      await writeGalleriesConfig(
        recoverDir,
        galleries.map((g) =>
          withoutDefaultLayout(g, siteCfg.gallery_default_layout),
        ),
      );

      // -- Assertions --
      const recoveredSite = parseYaml(
        await readFile(
          resolve(recoverDir, 'site', 'config', 'site.yaml'),
          'utf-8',
        ),
      ) as {
        title: string;
        theme: string;
        language?: string;
        default_photographer?: string;
        gallery_default_layout?: string;
      };
      const originalSite = parseYaml(
        await readFile(
          resolve(FIXTURE_DIR, 'site', 'config', 'site.yaml'),
          'utf-8',
        ),
      ) as { title: string; theme: string };
      expect(recoveredSite.theme).toBe(theme);
      expect(recoveredSite.language).toBe('de');
      expect(recoveredSite.title).toBe(originalSite.title);
      expect(recoveredSite.default_photographer).toBe('Jane Roe');

      // Layouts: the site default, and the one gallery that differs
      const hasLayouts = !THEMES_WITHOUT_LAYOUTS.includes(theme);
      expect(recoveredSite.gallery_default_layout).toBe(
        hasLayouts ? 'grid' : undefined,
      );
      const recoveredGalleries = parseYaml(
        await readFile(
          resolve(recoverDir, 'site', 'config', 'galleries.yaml'),
          'utf-8',
        ),
      ) as { galleries: GalleryEntry[] };
      expect(
        Object.fromEntries(
          recoveredGalleries.galleries.map((g) => [g.slug, g.layout]),
        ),
      ).toEqual({
        'test-gallery': hasLayouts ? 'masonry' : undefined,
        'post-assets': undefined,
      });

      // Every original sidecar is recovered with the same values, in listed
      // and unlisted galleries alike.
      for (const gallerySlug of ['test-gallery', 'post-assets']) {
        const originalDir = resolve(
          FIXTURE_DIR,
          'site',
          'content',
          'photos',
          gallerySlug,
        );
        const yamlFiles = (await readdir(originalDir)).filter((f) =>
          f.endsWith('.yaml'),
        );
        expect(yamlFiles.length).toBeGreaterThan(0);
        for (const yamlFile of yamlFiles) {
          const recoveredPath = resolve(
            recoverDir,
            'site',
            'content',
            'photos',
            gallerySlug,
            yamlFile,
          );
          expect(
            existsSync(recoveredPath),
            `missing sidecar for ${gallerySlug}/${yamlFile}`,
          ).toBe(true);
          const original = parseYaml(
            await readFile(resolve(originalDir, yamlFile), 'utf-8'),
          ) as Record<string, unknown>;
          const recovered = parseYaml(
            await readFile(recoveredPath, 'utf-8'),
          ) as Record<string, unknown>;
          expect(recovered, `${gallerySlug}/${yamlFile}`).toMatchObject(
            original,
          );
        }
      }

      // The hidden photo comes back hidden
      const hidden = parseYaml(
        await readFile(
          resolve(
            recoverDir,
            'site/content/photos/test-gallery/hidden-photo.yaml',
          ),
          'utf-8',
        ),
      ) as Record<string, unknown>;
      expect(hidden).toMatchObject({
        title: 'Hidden Photo',
        photographer: 'John Doe',
        listed: false,
      });

      // The recovered project builds, with the same photos as the original.
      await mkdir(resolve(recoverDir, 'themes'), { recursive: true });
      await symlink(themeDir(theme), resolve(recoverDir, 'themes', theme));
      const rebuilt = await build(recoverDir);
      expect(rebuilt.success).toBe(true);
      expect(rebuilt.photoCount).toBe(originalBuild.photoCount);
    }, 60_000);
  });
});
