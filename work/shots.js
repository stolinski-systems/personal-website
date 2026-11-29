// Screenshot switcher for the project pages: tabs pick a picture, a click on the
// picture goes to the next one. The pictures are real screens, not drawings.
(function () {
  document.querySelectorAll('[data-shots]').forEach(function (box) {
    var tabs = Array.prototype.slice.call(box.querySelectorAll('[role="tab"]'));
    var img = box.querySelector('img');
    var cap = box.querySelector('figcaption');
    function show(i) {
      var t = tabs[i];
      tabs.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      img.src = t.getAttribute('data-src');
      img.alt = t.getAttribute('data-cap');
      cap.textContent = t.getAttribute('data-cap');
    }
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { show(i); }); });
    img.addEventListener('click', function () {
      var now = tabs.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; });
      show((now + 1) % tabs.length);
    });
    tabs.forEach(function (t) { var pre = new Image(); pre.src = t.getAttribute('data-src'); });
  });
})();
