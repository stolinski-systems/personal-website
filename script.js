// Gallery lightbox
const lightbox = document.getElementById('lightbox');

if (lightbox) {
  const lightboxImg = lightbox.querySelector('img');

  document.querySelectorAll('.gallery-item').forEach(item => {
    item.addEventListener('click', () => {
      lightboxImg.src = item.getAttribute('data-full');
      lightboxImg.alt = item.querySelector('img')?.alt || 'Full-size photo';
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
    });
  });

  const closeLightbox = () => {
    lightbox.hidden = true;
    lightboxImg.src = '';
    document.body.style.overflow = '';
  };

  lightbox.addEventListener('click', closeLightbox);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !lightbox.hidden) closeLightbox();
  });
}

// Respect reduced-motion: show the hero poster instead of playing the video
const heroVideo = document.querySelector('.hero-media');
if (heroVideo && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  heroVideo.removeAttribute('autoplay');
  heroVideo.pause();
}

// Flight log: keep the newest entries in view and fold the rest behind one
// button, so the log no longer takes over the page. Without JS every entry shows.
const flightLog = document.querySelector('#flight .log');
if (flightLog) {
  const rows = flightLog.querySelectorAll('.log-row');
  const keep = 6;
  if (rows.length > keep) {
    rows.forEach((row, i) => { if (i >= keep) row.classList.add('is-extra'); });
    flightLog.classList.add('is-collapsed');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'log-more';
    more.setAttribute('aria-expanded', 'false');
    const label = () => (flightLog.classList.contains('is-collapsed')
      ? 'SHOW ALL ' + rows.length + ' ENTRIES'
      : 'SHOW FEWER');
    more.textContent = label();
    more.addEventListener('click', () => {
      flightLog.classList.toggle('is-collapsed');
      more.setAttribute('aria-expanded', String(!flightLog.classList.contains('is-collapsed')));
      more.textContent = label();
    });
    flightLog.after(more);
  }
}
