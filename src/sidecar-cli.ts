import { resolve } from 'node:path';
import { build } from './build.js';
import {
  isDefaultGalleryConfig,
  loadGalleryConfigWithWarnings,
  loadSiteConfigWithNotices,
} from './config.js';
import { createGalleryToggle } from './config-edit.js';
import { renderMessage } from './messages.js';
import { createPlainReporter, failureMessage } from './reporters/plain.js';
import { generateSidecars } from './sidecar.js';
import {
  scanGallery,
  writeSidecarEdits,
  type SidecarEditTarget,
} from './sidecar-edit.js';
import { parseSidecarArgs, runSidecarFlow } from './sidecar-flow.js';
import { runPlainEditor } from './sidecar-plain.js';
import {
  detectPreview,
  detectUiMode,
  queryCellRatio,
  showsLiveProgress,
  type TerminalInfo,
} from './terminal/capabilities.js';
import { terminalOutput } from './terminal/output.js';
import { createLiveReporter } from './tui/build-progress.js';
import { runSidecarApp } from './tui/sidecar-app.js';

async function main(): Promise<void> {
  let options;
  try {
    options = parseSidecarArgs(process.argv.slice(2));
  } catch (error: unknown) {
    terminalOutput.error(
      error instanceof Error ? error.message : String(error),
    );
    process.exitCode = 1;
    return;
  }

  const projectDir = resolve(process.cwd());
  const terminal: TerminalInfo = {
    isTTY: process.stdin.isTTY && process.stdout.isTTY,
    columns: process.stdout.columns,
    rows: process.stdout.rows,
    env: process.env,
  };
  const mode = detectUiMode(terminal, options.plain);
  if (mode === 'none') {
    terminalOutput.error(
      'npm run sidecar needs an interactive terminal (stdin and stdout must not be redirected).',
    );
    process.exitCode = 1;
    return;
  }

  let loadedSite;
  let galleryConfig;
  let galleryWarnings;
  try {
    loadedSite = await loadSiteConfigWithNotices(projectDir);
    ({ config: galleryConfig, warnings: galleryWarnings } =
      await loadGalleryConfigWithWarnings(projectDir));
  } catch (error: unknown) {
    terminalOutput.error(
      renderMessage(failureMessage(error, 'Could not load the site config')),
    );
    process.exitCode = 1;
    return;
  }
  const siteConfig = loadedSite.config;
  const galleries = galleryConfig.galleries;
  // h in the gallery question, guarded by allow_config_edits (ADR-022).
  const galleryToggle = createGalleryToggle({
    projectDir,
    setting: loadedSite.configEdits,
    settingValue: loadedSite.configEditsValue,
    hasGalleryList: !isDefaultGalleryConfig(galleryConfig),
  });
  if (galleries.length === 0) {
    terminalOutput.error('✗ No galleries found in site/config/galleries.yaml.');
    process.exitCode = 1;
    return;
  }
  const unknown = options.galleries.filter(
    (slug) => !galleries.some((g) => g.slug === slug),
  );
  if (unknown.length > 0) {
    terminalOutput.error(
      `✗ No gallery ${unknown.map((s) => `"${s}"`).join(', ')} in galleries.yaml. Known: ${galleries.map((g) => g.slug).join(', ')}.`,
    );
    process.exitCode = 1;
    return;
  }

  const photosDir = resolve(projectDir, 'site', 'content', 'photos');
  const scan = async (
    slugs: readonly string[],
  ): Promise<readonly SidecarEditTarget[]> => {
    const all: SidecarEditTarget[] = [];
    for (const slug of slugs) {
      all.push(...(await scanGallery(resolve(photosDir, slug), slug)));
    }
    return all;
  };
  const loadTargets = async (
    slugs: readonly string[],
  ): Promise<readonly SidecarEditTarget[]> => {
    // Without --build, sidecars of new photos are created here, as before.
    if (!options.build) {
      for (const slug of slugs) {
        await generateSidecars(
          resolve(photosDir, slug),
          siteConfig.read_gps_from_files,
        );
      }
    }
    return scan(slugs);
  };
  const preview = detectPreview(terminal, options.preview);

  process.exitCode = await runSidecarFlow(options, {
    build: (buildOptions) => build(projectDir, buildOptions),
    // --plain asks for no full-screen output, so plain progress lines too.
    reporter: () =>
      mode === 'full' && showsLiveProgress(terminal)
        ? createLiveReporter(projectDir)
        : createPlainReporter(),
    log: (line) => {
      console.log(line);
    },
    edit: async () => {
      const shared = {
        galleries,
        preselected: options.galleries,
        initialFilter: options.filter,
        initialSort: options.sort,
        loadTargets,
        allTargets: await scan(galleries.map((g) => g.slug)),
        defaultLicense: siteConfig.license,
        defaultPhotographer: siteConfig.default_photographer,
        preview,
        write: writeSidecarEdits,
        galleryToggle,
        startupWarnings: [...loadedSite.warnings, ...galleryWarnings],
      };
      if (mode === 'plain') return runPlainEditor(shared);
      const cellRatio = await queryCellRatio(process.stdin, process.stdout);
      return runSidecarApp({
        ...shared,
        cellRatio,
        writeRaw: (data) => {
          process.stdout.write(data);
        },
      });
    },
  });
}

void main();
