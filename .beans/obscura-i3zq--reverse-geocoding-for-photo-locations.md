---
# obscura-i3zq
title: Reverse geocoding for photo locations
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:14:44Z
updated_at: 2026-12-29T18:37:01Z
blocked_by:
    - obscura-0fku
---

## Problem

Many photos have GPS coordinates in their EXIF data, but the `location` field in the sidecar remains empty until the photographer fills it in manually. Looking up coordinates and typing "Kreuzberg, Berlin" for dozens of photos is tedious. The data is right there — we should use it.

## Update (2026-12-29)

- Coordinates are only read once obscura-0fku is built, and only if its setting is switched on (off by default). So this waits for it.
- Looking up a place sends the coordinates to a third party, OpenStreetMap. That needs a choice of its own, off by default too: allowing GPS in sidecars doesn't mean allowing this. The requirement "automatically" and the flag to switch it off (below) are to be rethought.

## Requirements

- When generating a new sidecar file, if GPS coordinates are available and `location` is empty, automatically reverse-geocode the coordinates into a human-readable location name
- Use OpenStreetMap's Nominatim API (free, no API key required, respects OSM usage policy)
- The auto-filled location is a suggestion — it goes into the sidecar as a pre-filled value that the user can edit
- Respect Nominatim's rate limit (1 request/second) — batch geocoding must throttle appropriately
- Must work offline gracefully: if geocoding fails (no network, API down), log a warning and leave the field empty
- The sidecar CLI should also offer to geocode when a photo has coordinates but no location

## Considerations

- Nominatim returns structured address data (city, state, country, etc.) — we need a strategy for formatting this into a concise location string. Something like "Neighborhood, City" or "City, Country" depending on specificity
- Could cache geocoding results to avoid re-requesting for photos taken at the same coordinates (common for a shoot at one location)
- The PRD lists this as a future epic — implementing it at sidecar generation time keeps it non-destructive and opt-in
- Consider a config flag to disable auto-geocoding for photographers who prefer manual location entry
