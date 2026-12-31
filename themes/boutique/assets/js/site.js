/* Boutique: dark mode and menu */

// Dark mode: the button overrides the system setting, and the choice is kept.
// The new mode floods the page from the button; at once with reduced motion
// and in browsers without view transitions.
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
    localStorage.setItem('theme', next);
    function apply() {
      root.setAttribute('data-theme', next);
    }
    if (
      !document.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      apply();
      return;
    }
    var box = btn.getBoundingClientRect();
    var x = box.left + box.width / 2;
    var y = box.top + box.height / 2;
    var radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    document
      .startViewTransition(apply)
      .ready.then(function () {
        var at = 'px at ' + x + 'px ' + y + 'px)';
        root.animate(
          { clipPath: ['circle(0' + at, 'circle(' + radius + at] },
          {
            duration: 650,
            easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(function () {
        // Skipped, e.g. by pressing Enter twice: the mode changes anyway
      });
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
