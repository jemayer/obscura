/* Boutique: dark mode, menu and masonry */

// Dark mode: the button overrides the system setting, and the choice is kept
(function () {
  var btn = document.querySelector('.theme-toggle');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var root = document.documentElement;
    var current = root.getAttribute('data-theme');
    var isDark =
      current === 'dark' ||
      (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var next = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  });
})();

// Menu on narrow screens. While it covers the page, only the header can be
// reached with the keyboard.
(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  var behind = document.querySelectorAll('main, .site-footer, .skip-link');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.classList.toggle('nav-open', open);
    behind.forEach(function (el) {
      el.inert = open;
    });
  }

  function isOpen() {
    return toggle.getAttribute('aria-expanded') === 'true';
  }

  toggle.addEventListener('click', function () {
    setOpen(!isOpen());
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setOpen(false);
  });
  // The wide layout has no menu to close
  window.matchMedia('(min-width: 60em)').addEventListener('change', function () {
    if (isOpen()) setOpen(false);
  });
})();

// Grid or masonry. The grid is plain CSS. Masonry places each photo by its
// known shape (width and height), never by the loaded file, so nothing moves
// while photos arrive.
(function () {
  var STORAGE_KEY = 'gallery-layout';
  var ROW = 4; // grid-auto-rows of .gallery-grid--masonry
  var grids = document.querySelectorAll('.gallery-grid');
  if (!grids.length) return;

  var current =
    localStorage.getItem(STORAGE_KEY) ||
    grids[0].getAttribute('data-default-layout') ||
    'grid';

  function place(grid) {
    var items = Array.prototype.slice.call(
      grid.querySelectorAll('.gallery-item'),
    );
    var heights = items.map(function (item) {
      var img = item.querySelector('img');
      var text = item.querySelector('.gallery-item__text');
      var photo = img
        ? (img.getAttribute('height') / img.getAttribute('width')) *
          item.getBoundingClientRect().width
        : 0;
      return photo + (text ? text.offsetHeight : 0);
    });
    items.forEach(function (item, i) {
      item.style.gridRowEnd = 'span ' + Math.ceil(heights[i] / ROW);
    });
  }

  function apply() {
    var masonry = current === 'masonry';
    grids.forEach(function (grid) {
      grid.classList.toggle('gallery-grid--masonry', masonry);
      if (masonry) place(grid);
    });
    document.querySelectorAll('.layout-btn').forEach(function (btn) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-layout') === current),
      );
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.layout-btn');
    if (!btn) return;
    current = btn.getAttribute('data-layout');
    localStorage.setItem(STORAGE_KEY, current);
    apply();
  });

  var timer;
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(apply, 100);
  });
  // Titles can wrap differently once the font is there
  if (document.fonts) document.fonts.addEventListener('loadingdone', apply);

  apply();
})();
