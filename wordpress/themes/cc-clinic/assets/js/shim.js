// The block editor can't store data-* attributes, so page content marks them
// with classes and this restores the attributes the site's scripts look for.
// Loaded (deferred) before main.js, pessary.js and brand-motion.js.
(function () {
  document.querySelectorAll('.is-reveal').forEach(function (el) { el.setAttribute('data-reveal', ''); });
  document.querySelectorAll('.is-motion-reveal').forEach(function (el) {
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    if (img) img.setAttribute('data-motion', 'reveal');
  });
  document.querySelectorAll('.is-motion-hover').forEach(function (el) {
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    if (img) img.setAttribute('data-motion', 'hover');
  });
  document.querySelectorAll('.is-picker').forEach(function (el) { el.setAttribute('data-picker', ''); });

  // Splash: the headline rises word by word (skipped for Reduce motion).
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var h1 = document.querySelector('.splash h1');
  if (!h1 || h1.children.length) return;
  var words = h1.textContent.trim().split(/\s+/);
  h1.setAttribute('aria-label', words.join(' '));
  h1.textContent = '';
  words.forEach(function (word, i) {
    var span = document.createElement('span');
    span.className = 'rise-word' + (i === words.length - 1 ? ' rise-word--hl' : '');
    span.style.setProperty('--i', i);
    span.setAttribute('aria-hidden', 'true');
    span.textContent = word;
    h1.appendChild(span);
    if (i < words.length - 1) h1.appendChild(document.createTextNode(' '));
  });
})();
