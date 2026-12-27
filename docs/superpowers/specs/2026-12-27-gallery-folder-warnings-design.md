# Gallery folder warnings (obscura-mahy)

## Why

A gallery needs both a folder under `site/content/photos/` and an entry in
`site/config/galleries.yaml`. When the two don't line up, the build says
nothing: a beginner drops in a new folder, builds, and no gallery appears; a
typo in a slug builds an empty gallery page; a folder whose case differs from
its slug works on macOS and comes out empty on a Linux host.

## Goals

Warn, and carry on building, in three cases:

1. **Folder without an entry.** A folder (not hidden) that holds at least one
   photo file and matches no slug, not even ignoring case.

   ```
   ⚠ Folder site/content/photos/berlin/ has 12 photos but no gallery configuration.
     Add an entry to site/config/galleries.yaml (slug: berlin) for the gallery to build.
   ```

   "1 photo" for a single one.

2. **Case mismatch.** A folder and a slug that are equal only when case is
   ignored.

   ```
   ⚠ Folder Berlin/ and slug "berlin" in galleries.yaml differ in case.
     This works on macOS and Windows, on Linux the gallery will stay empty. Rename one so they match.
   ```

3. **Entry without a folder.** A slug that matches no folder, not even ignoring
   case.

   ```
   ⚠ Gallery "berlin" in site/config/galleries.yaml has no folder.
     Create site/content/photos/berlin/ for its photos, or remove the entry.
   ```

Wording of 1 and 2 is the maintainer's; 3 follows their style. Like the other
warnings, each starts with ⚠ and its second line is indented to align; printed
during the build, each is set apart by one empty line before and after.

## Non-goals

- No hard error: the build goes on, as today.
- No warning for an empty folder, or one holding no photo files (only
  unsupported formats or other files): it is not a gallery yet.
- No warning for an entry whose folder exists but is empty.
- No change to how galleries are loaded.

## Approach

One sensible way: a function in a new module `src/gallery-folders.ts` lists
the folders in `site/content/photos/` once, compares them with the configured
slugs (exactly, then ignoring case), and returns the warning messages. The
build calls it in the `validate` stage and emits each one as a `warning`
event, like the image-config warnings.

Events, not the end-of-build warning list, because `npm run dev` shows only
events; the live view and `npm run build` show both.

## Calls left to the builder (marked as such)

- A missing `site/content/photos/` folder: no folder warnings at all for case
  1 and 2; case 3 still applies per entry. *(my call)*
- When `galleries.yaml` itself is missing, the built-in default has one
  `post-assets` entry; case 3 is skipped for it, so a site without that file
  isn't warned about a gallery it never configured. *(my call)*
- A folder is matched to a slug exactly first; only folders and slugs left over
  are compared ignoring case, so `berlin/` plus `Berlin/` with slug `berlin`
  gives one case-1 warning for `Berlin/`, not a case-2 one. *(my call)*
- Order of the warnings: folders in name order, then entries in file order.
  *(my call)*
- Tests: unit tests of the function on temporary folders for all three cases
  and the non-goals; one build test that the warning arrives as an event.
