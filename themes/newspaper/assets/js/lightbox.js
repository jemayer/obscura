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
    // The caption has the same height for every photo: one line, on phones
    // two. What fits is measured here before it is shown, and the photo leaves
    // room for it.
    var ruler = document.createElement('div');
    ruler.className = 'pswp-caption';
    ruler.style.cssText = 'position: fixed; visibility: hidden';
    ruler.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ruler);

    function captionFor(data) {
      return fittingCaption(
        data,
        displayFields,
        window.matchMedia(PHONE).matches,
        ruler,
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

    var pswpOptions = {
      dataSource: slides,
      index: index,
      bgOpacity: 0.95,
      showHideAnimationType: 'fade',
      paddingFn: function (viewport, data) {
        ruler.innerHTML = captionFor(data);
        return {
          top: 60,
          bottom: ruler.offsetHeight + 10,
          left: 20,
          right: 20,
        };
      },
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

    lightbox.on('destroy', function () {
      ruler.remove();
    });

    lightbox.init();
  }

  // The same width as in lightbox.css
  var PHONE = '(max-width: 47.999em)';

  // What the caption leaves out first if it doesn't fit; the photo page has it
  var LESS_IMPORTANT_FIRST = [
    'camera',
    'date',
    'photographer',
    'license',
    'location',
  ];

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
   * The caption with as much data as fits, tried out in `ruler`. On phones the
   * data has a line of its own, without the camera; its last item stays even
   * if it is too long, and ends in dots.
   */
  function fittingCaption(data, displayFields, isPhone, ruler) {
    var fields = displayFields.filter(function (name) {
      return !isPhone || name !== 'camera';
    });
    ruler.innerHTML = captionHtml(data, fields);
    LESS_IMPORTANT_FIRST.forEach(function (field) {
      if (fields.indexOf(field) === -1 || fits(ruler, isPhone)) return;
      var fewer = fields.filter(function (name) {
        return name !== field;
      });
      if (isPhone && !dataLine(data, fewer)) return;
      fields = fewer;
      ruler.innerHTML = captionHtml(data, fields);
    });
    return ruler.innerHTML;
  }

  function fits(ruler, isPhone) {
    var isWhole = function (el) {
      return !el || el.scrollWidth <= el.clientWidth;
    };
    return isPhone
      ? isWhole(ruler.querySelector('.pswp-caption__meta'))
      : isWhole(ruler) && isWhole(ruler.querySelector('.pswp-caption__title'));
  }

  function captionHtml(data, fields) {
    var line = dataLine(data, fields);
    return (
      (data.title
        ? '<span class="pswp-caption__title">' + escapeHtml(data.title) + '</span>'
        : '') +
      (line ? '<span class="pswp-caption__meta">' + line + '</span>' : '') +
      (data.permalink
        ? '<a class="pswp-caption__link" href="' + escapeHtml(data.permalink) +
          '">View details &rarr;</a>'
        : '')
    );
  }

  // Place, camera, date, photographer and license, as far as chosen
  function dataLine(data, fields) {
    var show = function (field) {
      return fields.indexOf(field) !== -1 && data[field];
    };
    var items = [];
    if (show('location')) items.push(escapeHtml(data.location));
    if (show('camera')) items.push(escapeHtml(data.camera));
    if (show('date')) items.push(escapeHtml(data.date));
    if (show('photographer')) items.push('by ' + escapeHtml(data.photographer));
    if (show('license')) {
      var label = escapeHtml(LICENSE_LABELS[data.license] || data.license);
      var url = LICENSE_URLS[data.license];
      items.push(
        url
          ? '<a class="pswp-caption__license" href="' + url +
              '" target="_blank" rel="noopener noreferrer">' + label + '</a>'
          : label,
      );
    }
    return items.join(' &middot; ');
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  // Init on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLightbox);
  } else {
    initLightbox();
  }
})();
