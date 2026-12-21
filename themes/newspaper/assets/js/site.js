/*
 * Newspaper: the edition toggle and the menu button. No layout logic: the
 * picture spreads are plain HTML and CSS.
 */
(function () {
  var root = document.documentElement;

  // Light edition <-> Late Edition. Same key and values as the other
  // themes, so a visitor's choice survives a theme change.
  var edition = document.querySelector('.theme-toggle');
  if (edition) {
    edition.addEventListener('click', function () {
      var current = root.getAttribute('data-theme');
      var isLate =
        current === 'dark' ||
        (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
      var next = isLate ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  }

  // Menu button on narrow screens: opens the links below the bar.
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('is-open', open);
  }

  toggle.addEventListener('click', function () {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
})();
