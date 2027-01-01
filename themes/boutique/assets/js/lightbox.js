/**
 * Obscura lightbox — PhotoSwipe integration
 *
 * Expects gallery items with this markup:
 *
 *   <a class="gallery-item" href="/photography/gallery/photo/"
 *      data-pswp-src="/assets/images/gallery/photo-2400w.webp"
 *      data-pswp-width="2400"
 *      data-pswp-height="1600"
 *      data-pswp-title="Photo Title"
 *      data-pswp-location="Berlin, Germany"
 *      data-pswp-caption="What the photo shows"
 *      data-pswp-camera="Leica M10"
 *      data-pswp-lens="Summicron 35"
 *      data-pswp-settings="35mm · f/8"
 *      data-pswp-date="2024-11-15"
 *      data-pswp-permalink="/photography/gallery/photo/">
 *     <img src="..." alt="..." />
 *   </a>
 */

(function () {
  'use strict';

  function initLightbox() {
    var grids = document.querySelectorAll('.gallery-grid');
    if (!grids.length) return;

    // PhotoSwipe must be loaded globally (via script tag or import)
    if (typeof PhotoSwipe === 'undefined') {
      console.warn('PhotoSwipe not loaded — lightbox disabled');
      return;
    }

    grids.forEach(function (grid) {
      // Read display-field config from data attribute (default: show all)
      var fieldsAttr = grid.getAttribute('data-lightbox-fields') || '';
      var displayFields = fieldsAttr ? fieldsAttr.split(',') : ['date', 'camera', 'lens', 'settings', 'location', 'tags', 'photographer', 'license'];

      grid.addEventListener('click', function (e) {
        var item = e.target.closest('.gallery-item');
        if (!item) return;
        // With a modifier key the browser opens the photo page, in a new tab
        // or window
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();

        var items = Array.from(grid.querySelectorAll('.gallery-item'));
        var index = items.indexOf(item);

        var slides = items.map(function (el) {
          return {
            src: el.getAttribute('data-pswp-src') || '',
            width: parseInt(el.getAttribute('data-pswp-width') || '0', 10),
            height: parseInt(el.getAttribute('data-pswp-height') || '0', 10),
            alt: el.querySelector('img')
              ? el.querySelector('img').getAttribute('alt') || ''
              : '',
            title: el.getAttribute('data-pswp-title') || '',
            location: el.getAttribute('data-pswp-location') || '',
            caption: el.getAttribute('data-pswp-caption') || '',
            camera: el.getAttribute('data-pswp-camera') || '',
            lens: el.getAttribute('data-pswp-lens') || '',
            settings: el.getAttribute('data-pswp-settings') || '',
            date: el.getAttribute('data-pswp-date') || '',
            license: el.getAttribute('data-pswp-license') || '',
            photographer: el.getAttribute('data-pswp-photographer') || '',
            permalink: el.getAttribute('data-pswp-permalink') || '',
          };
        });

        openLightbox(slides, index, displayFields);
      });
    });
  }

  var PANEL_WIDTH = 240;

  /**
   * Where the text stands: below the photo with all data ("full"), below it in
   * a short version on small windows ("short"), or to the right of it on a
   * phone held sideways ("panel"), because height is what it lacks.
   */
  function textMode(viewport) {
    if (viewport.x < 640) return 'short';
    if (viewport.y <= 480) return 'panel';
    return viewport.y >= 700 ? 'full' : 'short';
  }

  function setMode(el, mode) {
    ['full', 'short', 'panel'].forEach(function (name) {
      el.classList.toggle('pswp--' + name, name === mode);
    });
  }

  /** The space around a photo; `measure` gives the height of its text. */
  function photoPadding(viewport, measure) {
    var mode = textMode(viewport);
    if (mode === 'panel') {
      return { top: 12, bottom: 12, left: 20, right: PANEL_WIDTH + 20 };
    }
    // 76: the arrows stand beside the photo, not on it
    var side = viewport.x < 768 ? 0 : 76;
    return {
      top: 60,
      bottom: measure(mode) + (side ? 8 : 0),
      left: side,
      right: side,
    };
  }

  /** Height of a photo's text, measured before the photo is placed. */
  function textHeight(data, displayFields, mode) {
    var box = document.createElement('div');
    box.className = 'pswp-measure';
    setMode(box, mode);
    box.innerHTML =
      '<div class="pswp-caption">' + captionHtml(data, displayFields) + '</div>';
    document.body.appendChild(box);
    var height = box.firstChild.offsetHeight;
    box.remove();
    return height;
  }

  var LICENSES = {
    'all-rights-reserved': ['\u00A9 All Rights Reserved'],
    'CC-BY-4.0': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    'CC-BY-SA-4.0': ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    'CC-BY-NC-4.0': ['CC BY-NC 4.0', 'https://creativecommons.org/licenses/by-nc/4.0/'],
    'CC-BY-NC-SA-4.0': ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'],
    'CC-BY-ND-4.0': ['CC BY-ND 4.0', 'https://creativecommons.org/licenses/by-nd/4.0/'],
    'CC-BY-NC-ND-4.0': ['CC BY-NC-ND 4.0', 'https://creativecommons.org/licenses/by-nc-nd/4.0/'],
    'CC0-1.0': ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  };

  // Two groups, each a list of its own: the photo, then the gear ("gear", left
  // out in the short version). No tags: they are on the photo page.
  var FIELDS = [
    { name: 'photographer', label: 'Photographer' },
    { name: 'date', label: 'Date' },
    { name: 'location', label: 'Location' },
    { name: 'license', label: 'License' },
    { name: 'camera', label: 'Camera', gear: true },
    { name: 'lens', label: 'Lens', gear: true },
    { name: 'settings', label: 'Settings', gear: true },
  ];

  function fieldValue(name, value) {
    if (name !== 'license') return escapeHtml(value);
    var license = LICENSES[value] || [value];
    return license[1]
      ? '<a href="' + license[1] + '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(license[0]) + '</a>'
      : escapeHtml(license[0]);
  }

  function listHtml(data, displayFields, gear) {
    var rows = FIELDS.filter(function (field) {
      return !!field.gear === gear &&
        displayFields.indexOf(field.name) !== -1 && data[field.name];
    }).map(function (field) {
      return '<div><dt>' + field.label + '</dt><dd>' +
        fieldValue(field.name, data[field.name]) + '</dd></div>';
    });
    if (!rows.length) return '';
    return '<dl' + (gear ? ' class="pswp-caption__gear"' : '') + '>' +
      rows.join('') + '</dl>';
  }

  function captionHtml(data, displayFields) {
    var html = '';
    if (data.title) {
      html += '<p class="pswp-caption__title">' + escapeHtml(data.title) + '</p>';
    }
    if (data.caption) {
      html += '<p class="pswp-caption__text">' + escapeHtml(data.caption) + '</p>';
    }
    var lists = [false, true].map(function (gear) {
      return listHtml(data, displayFields, gear);
    }).join('');
    if (lists) {
      html += '<div class="pswp-caption__data">' + lists + '</div>';
    }
    if (data.permalink) {
      html += '<a class="btn pswp-caption__link" href="' + escapeHtml(data.permalink) +
        '">Open photo page</a>';
    }
    return html;
  }

  /** What a screen reader says when another photo appears. */
  function announcement(data, position, count) {
    return 'Photo ' + position + ' of ' + count +
      (data.alt || data.title ? ': ' + (data.alt || data.title) : '');
  }

  function openLightbox(slides, index, displayFields) {
    var lightbox = new PhotoSwipe({
      dataSource: slides,
      index: index,
      bgOpacity: 1,
      showHideAnimationType: 'fade',
      // Keeps the text off the photo, whatever its height
      paddingFn: function (viewport, itemData) {
        return photoPadding(viewport, function (mode) {
          return textHeight(itemData, displayFields, mode);
        });
      },
      closeOnVerticalDrag: true,
    });

    function placeText() {
      setMode(
        lightbox.element,
        textMode({ x: window.innerWidth, y: window.innerHeight }),
      );
      lightbox.element.style.setProperty('--bq-panel', PANEL_WIDTH + 'px');
    }

    lightbox.on('uiRegister', function () {
      placeText();
      // Without these, a screen reader announces a dialog without a name and
      // may go on reading the page behind it
      lightbox.element.setAttribute('aria-label', 'Photo viewer');
      lightbox.element.setAttribute('aria-modal', 'true');
      lightbox.ui.registerElement({
        name: 'announcement',
        isButton: false,
        appendTo: 'root',
        onInit: function (el) {
          el.className = 'visually-hidden';
          el.setAttribute('role', 'status');
          lightbox.on('change', function () {
            var slide = lightbox.currSlide;
            el.textContent = slide && slide.data
              ? announcement(slide.data, lightbox.currIndex + 1, slides.length)
              : '';
          });
        },
      });
      lightbox.ui.registerElement({
        name: 'custom-caption',
        order: 9,
        isButton: false,
        appendTo: 'root',
        onInit: function (el) {
          el.classList.add('pswp-caption');
          lightbox.on('change', function () {
            var slide = lightbox.currSlide;
            el.innerHTML =
              slide && slide.data ? captionHtml(slide.data, displayFields) : '';
            el.scrollTop = 0;
          });
        },
      });
    });
    lightbox.on('resize', placeText);

    lightbox.init();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // For the theme's tests
  window.BQLightbox = {
    textMode: textMode,
    photoPadding: photoPadding,
    caption: captionHtml,
    announcement: announcement,
  };

  // Init on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLightbox);
  } else {
    initLightbox();
  }
})();
