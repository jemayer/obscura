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
 *      data-pswp-camera="Leica M10"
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
      var displayFields = fieldsAttr
        ? fieldsAttr.split(',')
        : [
            'date',
            'camera',
            'lens',
            'settings',
            'location',
            'tags',
            'photographer',
            'license',
          ];

      grid.addEventListener('click', function (e) {
        var item = e.target.closest('.gallery-item');
        if (!item) return;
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
            camera: el.getAttribute('data-pswp-camera') || '',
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

  /** What a screen reader says when another photo appears. */
  function announcement(data, position, count) {
    var text = data.alt || data.title;
    return 'Photo ' + position + ' of ' + count + (text ? ': ' + text : '');
  }

  function openLightbox(slides, index, displayFields) {
    // The caption is one line. What fits depends on the photo and the window,
    // so it is measured here before it is shown. Each photo leaves exactly the
    // room its caption needs, so the paper strip never covers it.
    var ruler = document.createElement('div');
    ruler.className = 'pswp-caption';
    ruler.style.cssText = 'position: fixed; visibility: hidden';
    ruler.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ruler);

    function captionFor(data) {
      var isPhone = window.matchMedia(PHONE).matches;
      return (
        shortenCaption(displayFields, function (fields) {
          ruler.innerHTML = captionHtml(data, fields, isPhone);
          return fitsOneLine(ruler) ? ruler.innerHTML : null;
        }) || ruler.innerHTML
      );
    }

    function showCaption(el) {
      var slide = lightbox.currSlide;
      el.innerHTML = slide && slide.data ? captionFor(slide.data) : '';
      // With a mouse, a title cut off by dots can still be read
      var title = el.querySelector('.pswp-caption__title');
      if (title && title.scrollWidth > title.clientWidth) {
        title.title = slide.data.title;
      }
    }

    function padding(viewport, data) {
      ruler.innerHTML = captionFor(data);
      return {
        top: 60,
        bottom: ruler.offsetHeight + 20,
        left: 20,
        right: 20,
      };
    }

    var pswpOptions = {
      dataSource: slides,
      index: index,
      // the desk is solid: the gallery never shows through
      bgOpacity: 1,
      showHideAnimationType: 'fade',
      paddingFn: padding,
      closeOnVerticalDrag: true,

      // Custom caption
      captionEl: true,
    };

    var lightbox = new PhotoSwipe(pswpOptions);

    // Add custom caption UI
    lightbox.on('uiRegister', function () {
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
            el.textContent =
              slide && slide.data
                ? announcement(
                    slide.data,
                    lightbox.currIndex + 1,
                    slides.length,
                  )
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
            showCaption(el);
          });
          lightbox.on('resize', function () {
            showCaption(el);
          });
        },
      });
    });

    // Kiezkicker: two strips of tape over the photo's top corners. The zoom
    // wrapper has no size of its own, so the tape layer follows the image's
    // displayed size; it never touches the image.
    lightbox.on('imageSizeChange', function (e) {
      var wrap = e.slide && e.slide.container;
      if (!wrap) return;
      var tape = wrap.querySelector('.kk-lb-tape');
      if (!tape) {
        tape = document.createElement('div');
        tape.className = 'kk-lb-tape';
        tape.setAttribute('aria-hidden', 'true');
        wrap.appendChild(tape);
      }
      tape.style.width = e.width + 'px';
      tape.style.height = e.height + 'px';
    });

    lightbox.on('destroy', function () {
      ruler.remove();
    });

    lightbox.init();
  }

  // Kiezkicker's phone breakpoint, the same as in style.css
  var PHONE = '(max-width: 47.999em)';

  var LICENSE_LABELS = {
    'all-rights-reserved': '\u00A9 All Rights Reserved',
    'CC-BY-4.0': 'CC BY 4.0',
    'CC-BY-SA-4.0': 'CC BY-SA 4.0',
    'CC-BY-NC-4.0': 'CC BY-NC 4.0',
    'CC-BY-NC-SA-4.0': 'CC BY-NC-SA 4.0',
    'CC-BY-ND-4.0': 'CC BY-ND 4.0',
    'CC-BY-NC-ND-4.0': 'CC BY-NC-ND 4.0',
    'CC0-1.0': 'CC0 1.0',
  };

  var LICENSE_URLS = {
    'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/',
    'CC-BY-SA-4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
    'CC-BY-NC-4.0': 'https://creativecommons.org/licenses/by-nc/4.0/',
    'CC-BY-NC-SA-4.0': 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    'CC-BY-ND-4.0': 'https://creativecommons.org/licenses/by-nd/4.0/',
    'CC-BY-NC-ND-4.0': 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
    'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  };

  /**
   * The caption under the photo, as HTML. `displayFields` is the site's
   * lightbox_display_fields. On phones the caption is just the title and
   * a short link to the photo page, which lists everything else.
   */
  function captionHtml(data, displayFields, isPhone) {
    var parts = [];

    if (data.title) {
      parts.push(
        '<span class="pswp-caption__title">' +
          escapeHtml(data.title) +
          '</span>',
      );
    }

    if (!isPhone) {
      parts = parts.concat(details(data, displayFields));
    }

    if (data.permalink) {
      parts.push(
        '<a class="pswp-caption__link" href="' +
          escapeHtml(data.permalink) +
          '">' +
          (isPhone ? 'Details' : 'View details') +
          ' &rarr;</a>',
      );
    }

    return parts.join('');
  }

  // What the caption leaves out first if it doesn't fit; the photo page has it
  var LESS_IMPORTANT_FIRST = [
    'camera',
    'date',
    'photographer',
    'license',
    'location',
  ];

  /**
   * Tries the caption with all fields, then with one less at a time.
   * `attempt` gets the fields and returns the caption, or null if it is too
   * long. Null if not even the title alone fits: then the CSS cuts it.
   */
  function shortenCaption(displayFields, attempt) {
    var fields = displayFields.slice();
    var caption = attempt(fields);
    LESS_IMPORTANT_FIRST.forEach(function (field) {
      if (caption !== null || fields.indexOf(field) === -1) return;
      fields = fields.filter(function (name) {
        return name !== field;
      });
      caption = attempt(fields);
    });
    return caption;
  }

  function fitsOneLine(el) {
    var title = el.querySelector('.pswp-caption__title');
    return (
      el.scrollWidth <= el.clientWidth &&
      (!title || title.scrollWidth <= title.clientWidth)
    );
  }

  // Place, camera, date, photographer and licence, as far as chosen
  function details(data, displayFields) {
    var show = function (field) {
      return displayFields.indexOf(field) !== -1;
    };
    var parts = [];

    var meta = [];
    if (show('location') && data.location) meta.push(escapeHtml(data.location));
    if (show('camera') && data.camera) meta.push(escapeHtml(data.camera));
    if (show('date') && data.date) meta.push(escapeHtml(data.date));
    if (show('photographer') && data.photographer) {
      meta.push('by ' + escapeHtml(data.photographer));
    }

    if (meta.length) {
      parts.push(
        '<span class="pswp-caption__meta">' +
          meta.join(' &middot; ') +
          '</span>',
      );
    }

    if (show('license') && data.license) {
      var licenseLabel = LICENSE_LABELS[data.license] || data.license;
      var licenseUrl = LICENSE_URLS[data.license];
      if (licenseUrl) {
        parts.push(
          '<a class="pswp-caption__license" href="' +
            escapeHtml(licenseUrl) +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(licenseLabel) +
            '</a>',
        );
      } else {
        parts.push(
          '<span class="pswp-caption__license">' +
            escapeHtml(licenseLabel) +
            '</span>',
        );
      }
    }

    return parts;
  }

  // Text and attribute values alike: quotes too, for href="..."
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.KKLightbox = { caption: captionHtml, shorten: shortenCaption };

  // Init on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLightbox);
  } else {
    initLightbox();
  }
})();
