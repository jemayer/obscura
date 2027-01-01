/**
 * Opens a theme's lightbox without a browser: runs its `lightbox.js` with a
 * stand-in for PhotoSwipe and for the parts of the DOM it uses. Text isn't
 * escaped here as a browser would, and every character is one unit wide.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { themeDir } from './themes.js';

/** As much of a DOM element as the lightbox scripts use. */
class FakeElement {
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  readonly style = { setProperty: (): void => undefined };
  readonly classList = {
    add: (name: string): void => {
      this.className += ` ${name}`;
    },
    toggle: (): void => undefined,
  };
  className = '';
  innerHTML = '';
  textContent = '';

  constructor(
    attributes: Readonly<Record<string, string>> = {},
    readonly clientWidth = Infinity,
  ) {
    for (const [name, value] of Object.entries(attributes)) {
      this.setAttribute(name, value);
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  appendChild(child: FakeElement): void {
    this.children.push(child);
    this.innerHTML += child.innerHTML;
  }

  get scrollWidth(): number {
    return this.innerHTML.replace(/<[^>]*>/gu, '').replace(/&\w+;/gu, '.')
      .length;
  }

  /** The only child, or the first element in the HTML with this class. */
  querySelector(selector: string): FakeElement | null {
    if (this.children[0]) return this.children[0];
    const [, tag, html] =
      new RegExp(
        `<(\\w+) class="${selector.replace('.', '')}"[^>]*>(.*)`,
        'u',
      ).exec(this.innerHTML) ?? [];
    if (tag === undefined || html === undefined) return null;
    const found = new FakeElement({}, this.clientWidth);
    found.innerHTML = html.slice(0, html.indexOf(`</${tag}>`));
    return found;
  }

  remove(): void {
    // nothing to take it out of
  }
}

export interface LightboxPhoto {
  readonly title: string;
  readonly alt: string;
  readonly location?: string;
  readonly camera?: string;
  readonly date?: string;
  readonly license?: string;
}

export interface OpenLightbox {
  readonly dialog: FakeElement;
  readonly parts: readonly FakeElement[];
  /** Shows the photo at this index, as the arrow keys do. */
  readonly show: (index: number) => void;
}

export interface LightboxWindow {
  readonly isPhone?: boolean;
  /** How many characters fit on a line of the caption; default: any number. */
  readonly width?: number;
  /** Keys held during the click, e.g. `{ metaKey: true }`. */
  readonly keys?: Readonly<Record<string, boolean>>;
}

/** Runs a theme's lightbox script and clicks the first of these photos. */
export async function openLightbox(
  theme: string,
  photos: readonly LightboxPhoto[],
  { isPhone = false, width = Infinity, keys = {} }: LightboxWindow = {},
): Promise<OpenLightbox> {
  const dialog = new FakeElement();
  const parts: FakeElement[] = [];
  const handlers = new Map<string, (() => void)[]>();
  const emit = (event: string): void => {
    handlers.get(event)?.forEach((handler) => {
      handler();
    });
  };
  let show: ((index: number) => void) | undefined;

  class FakePhotoSwipe {
    readonly element = dialog;
    readonly ui = {
      registerElement: (part: { onInit: (el: FakeElement) => void }): void => {
        const el = new FakeElement({}, width);
        parts.push(el);
        part.onInit(el);
      },
    };
    currIndex: number;
    currSlide: { readonly data: unknown } | undefined;

    constructor(
      readonly options: {
        readonly dataSource: readonly unknown[];
        readonly index: number;
      },
    ) {
      this.currIndex = options.index;
    }

    on(event: string, handler: () => void): void {
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
    }

    init(): void {
      emit('uiRegister');
      show = (index): void => {
        this.currIndex = index;
        this.currSlide = { data: this.options.dataSource[index] };
        emit('change');
      };
      show(this.options.index);
    }
  }

  const items = photos.map(({ title, alt, ...data }) => {
    const item = new FakeElement({
      'data-pswp-title': title,
      'data-pswp-location': data.location ?? '',
      'data-pswp-camera': data.camera ?? '',
      'data-pswp-date': data.date ?? '',
      'data-pswp-license': data.license ?? '',
    });
    item.appendChild(new FakeElement({ alt }));
    return item;
  });
  let click: ((event: unknown) => void) | undefined;
  const grid = {
    getAttribute: (): null => null,
    querySelectorAll: (): readonly FakeElement[] => items,
    addEventListener: (_: string, handler: (event: unknown) => void): void => {
      click = handler;
    },
  };
  runInNewContext(
    await readFile(
      resolve(themeDir(theme), 'assets', 'js', 'lightbox.js'),
      'utf-8',
    ),
    {
      window: {
        innerWidth: 1280,
        innerHeight: 800,
        matchMedia: () => ({ matches: isPhone }),
      },
      document: {
        readyState: 'complete',
        body: new FakeElement(),
        querySelectorAll: () => [grid],
        createElement: () => new FakeElement({}, width),
        createTextNode: (text: string) => {
          const node = new FakeElement();
          node.innerHTML = text;
          return node;
        },
      },
      PhotoSwipe: FakePhotoSwipe,
    },
  );
  click?.({
    target: { closest: () => items[0] },
    preventDefault: () => undefined,
    ...keys,
  });
  if (!show) throw new Error('the lightbox did not open');
  return { dialog, parts, show };
}
