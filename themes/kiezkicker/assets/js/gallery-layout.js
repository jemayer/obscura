/*
 * Kiezkicker gallery layout: grid or masonry, with the toggle.
 *
 * Masonry places the cards itself instead of leaving it to CSS grid
 * auto-placement: each card goes into the shortest column, and when several
 * columns are about equally short (within `tolerance` px) into the leftmost
 * one. A row of similar cards therefore always fills left to right, and a
 * few pixels of label tape or font rendering never move a card to another
 * column. Heights are counted in 4px rows; the vertical gap is each card's
 * margin-bottom, measured with the card.
 */
(function (root) {
  'use strict';

  /**
   * @param {number[]} heights  card heights in px, margin included
   * @param {number} columns
   * @param {number} [unit=4]   row height in px
   * @param {number} [tolerance=24] px within which columns count as equal
   * @returns {{column: number, rowStart: number, span: number}[]}
   */
  function place(heights, columns, unit, tolerance) {
    unit = unit || 4;
    tolerance = tolerance == null ? 24 : tolerance;
    var cols = [];
    for (var i = 0; i < Math.max(1, columns); i++) cols.push(0);
    return heights.map(function (h) {
      var min = Math.min.apply(null, cols);
      var c = 0;
      while ((cols[c] - min) * unit > tolerance) c++;
      var span = Math.max(1, Math.ceil(h / unit));
      var placement = { column: c + 1, rowStart: cols[c] + 1, span: span };
      cols[c] += span;
      return placement;
    });
  }

  root.KKMasonry = { place: place };

  if (typeof document === 'undefined') return;

  var STORAGE_KEY = 'gallery-layout';
  var ROW = 4; // matches grid-auto-rows in CSS
  var grids = document.querySelectorAll('.gallery-grid');
  if (!grids.length) return;

  var defaultEl = document.querySelector('.gallery-grid[data-default-layout]');
  var current =
    localStorage.getItem(STORAGE_KEY) ||
    (defaultEl && defaultEl.getAttribute('data-default-layout')) ||
    'grid';

  function columnsOf(grid) {
    return (
      getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean)
        .length || 1
    );
  }

  // The page's width when the cards were last placed
  var placedAt = new WeakMap();

  function layoutMasonry(grid) {
    var items = Array.prototype.slice.call(
      grid.querySelectorAll('.gallery-item'),
    );
    // Drop the last placement first: a card left in column 3 of a grid that
    // now has 2 columns (an iPad turned to portrait) adds an implicit third
    // column, which would be counted and kept. Cleared, the cards also take
    // their new width before they are measured. Only when the width changed:
    // without their places the page is shorter, and Firefox and Safari would
    // move the scroll position each time a photo loads.
    var width = document.documentElement.clientWidth;
    if (placedAt.get(grid) !== width) clearMasonry(grid);
    placedAt.set(grid, width);
    var heights = items.map(function (item) {
      var margin = parseFloat(getComputedStyle(item).marginBottom) || 0;
      return item.offsetHeight + margin;
    });
    var placements = place(heights, columnsOf(grid), ROW);
    items.forEach(function (item, i) {
      var p = placements[i];
      item.style.gridColumn = String(p.column);
      item.style.gridRowStart = String(p.rowStart);
      item.style.gridRowEnd = 'span ' + p.span;
    });
  }

  function clearMasonry(grid) {
    grid.querySelectorAll('.gallery-item').forEach(function (item) {
      item.style.gridColumn = '';
      item.style.gridRowStart = '';
      item.style.gridRowEnd = '';
    });
  }

  function applyLayout(layout) {
    current = layout;
    grids.forEach(function (grid) {
      var isMasonry = layout === 'masonry';
      grid.classList.toggle('gallery-grid--masonry', isMasonry);
      if (isMasonry) layoutMasonry(grid);
      else clearMasonry(grid);
    });
  }

  // Lay out again (once per frame at most) when sizes may have changed:
  // a photo arrived, the fonts are in, the window was resized.
  var pending = 0;
  function relayout() {
    if (pending) return;
    pending = requestAnimationFrame(function () {
      pending = 0;
      if (current === 'masonry') grids.forEach(layoutMasonry);
    });
  }

  function updateButtons(layout) {
    document.querySelectorAll('.layout-btn').forEach(function (btn) {
      btn.classList.toggle(
        'is-active',
        btn.getAttribute('data-layout') === layout,
      );
    });
  }

  updateButtons(current);
  applyLayout(current);

  grids.forEach(function (grid) {
    grid.querySelectorAll('img').forEach(function (img) {
      if (!(img.complete && img.naturalHeight)) {
        img.addEventListener('load', relayout);
      }
    });
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(relayout);
  }
  window.addEventListener('load', relayout);
  window.addEventListener('resize', relayout);

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.layout-btn');
    if (!btn) return;
    var layout = btn.getAttribute('data-layout');
    applyLayout(layout);
    localStorage.setItem(STORAGE_KEY, layout);
    updateButtons(layout);
  });
})(window);
