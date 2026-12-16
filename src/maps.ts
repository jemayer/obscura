import type { Root } from 'mdast';
import type { VFile } from 'vfile';
import { visit } from 'unist-util-visit';
import type { Photo, SiteConfig } from './types.js';

export const DEFAULT_MAP_STYLE =
  'https://tiles.openfreemap.org/styles/positron';
export const DEFAULT_MAP_ZOOM = 10;

const MAPLIBRE = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl';
const MAP_SHORTCODE = /^\{\{<\s*map\s+"([^"\r\n]+)"\s+"([^"\r\n]+)"\s*>\}\}$/;
const MAP_PLACEHOLDER = /<!-- obscura-map ([0-9a-f]+) ([0-9a-f]+) -->/g;

export function mapCoordinates(
  longitude: unknown,
  latitude: unknown,
): readonly [number, number] | undefined {
  if (
    typeof longitude === 'number' &&
    typeof latitude === 'number' &&
    Math.abs(longitude) <= 180 &&
    Math.abs(latitude) <= 90
  ) {
    return [longitude, latitude];
  }
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Preserve the literal label before Markdown can interpret punctuation in it. */
export function remarkMapShortcodes() {
  return (tree: Root, file: VFile): void => {
    const source = String(file);
    visit(tree, 'paragraph', (node, index, parent) => {
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (
        start === undefined ||
        end === undefined ||
        !parent ||
        index === undefined
      )
        return;
      const match = MAP_SHORTCODE.exec(source.slice(start, end));
      if (!match?.[1] || !match[2]) return;
      parent.children[index] = {
        type: 'html',
        value: `<!-- obscura-map ${Buffer.from(match[1]).toString('hex')} ${Buffer.from(match[2]).toString('hex')} -->`,
      };
    });
  };
}

const MAP_ASSETS = `<link rel="stylesheet" href="${MAPLIBRE}.css">
<script src="${MAPLIBRE}.js"></script>
<script type="module">
  for (const container of document.querySelectorAll('.obscura-map[data-map-style]')) {
    const { mapStyle, mapZoom, longitude, latitude, locationName } = container.dataset;
    const location = [Number(longitude), Number(latitude)];
    const map = new maplibregl.Map({
      container,
      style: mapStyle,
      center: location,
      zoom: Number(mapZoom),
    });
    map.addControl(new maplibregl.NavigationControl());
    const label = document.createElement('strong');
    label.textContent = locationName;
    new maplibregl.Marker()
      .setLngLat(location)
      .setPopup(new maplibregl.Popup().setDOMContent(label))
      .addTo(map);
  }
</script>`;

export function replaceMapShortcodes(
  parts: readonly string[],
  photoIndex: ReadonlyMap<string, { photo: Photo }>,
  siteConfig: SiteConfig,
): string {
  const assets = new Set<string>();
  const style = escapeAttribute(siteConfig.map_style ?? DEFAULT_MAP_STYLE);
  const zoom = siteConfig.map_zoom ?? DEFAULT_MAP_ZOOM;
  const html = parts
    .map((part, index) => {
      if (index % 2 === 1) return part;
      return part.replace(
        MAP_PLACEHOLDER,
        (_match, slugHex: string, labelHex: string) => {
          const slug = Buffer.from(slugHex, 'hex').toString();
          const label = escapeAttribute(
            Buffer.from(labelHex, 'hex').toString(),
          );
          const entry = photoIndex.get(slug);
          if (!entry)
            return `<!-- map photo not found: ${escapeAttribute(slug)} -->`;
          const coordinates = entry.photo.sidecarCoordinates;
          if (!coordinates)
            return `<!-- map photo has no valid sidecar GPS coordinates: ${escapeAttribute(slug)} -->`;
          const [longitude, latitude] = coordinates;
          assets.add(MAP_ASSETS);
          const title = escapeAttribute(entry.photo.metadata.title || slug);
          return [
            '<div class="map-card">',
            '  <div class="map-card__image">',
            `    <div class="obscura-map" role="region" aria-label="${label}" data-location-name="${label}" data-map-style="${style}" data-map-zoom="${String(zoom)}" data-longitude="${String(longitude)}" data-latitude="${String(latitude)}" style="height: 450px;"></div>`,
            '  </div>',
            '  <div class="map-card__info">',
            `    <span class="map-card__title">Location: ${title}</span>`,
            `    <span class="map-card__meta">${latitude.toFixed(6)}, ${longitude.toFixed(6)}</span>`,
            '  </div>',
            '</div>',
          ].join('\n');
        },
      );
    })
    .join('');
  return [html, ...assets].join('\n');
}
