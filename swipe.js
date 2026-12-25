// Rows that are swiped sideways on a phone or tablet: a round arrow stands at each end that has more, and a tap on it moves the row on
document.querySelectorAll('.swipe').forEach(box => {
  const row = box.firstElementChild;
  const [back, on] = [['back', 'Show earlier ones', 'M15 5l-7 7 7 7'], ['on', 'Show more', 'M9 5l7 7-7 7']].map(([side, label, d]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'more ' + side; b.setAttribute('aria-label', label); b.hidden = true;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    b.onclick = () => row.scrollBy({ left: (side === 'on' ? 1 : -1) * row.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    box.append(b); return b;
  });
  const look = () => { back.hidden = row.scrollLeft < 8; on.hidden = row.scrollLeft > row.scrollWidth - row.clientWidth - 8; };
  row.addEventListener('scroll', look, { passive: true });
  new ResizeObserver(look).observe(row); look();
  const seen = new IntersectionObserver(all => { if (all.some(e => e.isIntersecting)) { seen.disconnect(); box.classList.add('hint'); } }, { threshold: 1 });   // the arrow nods a few times when the row is first seen
  seen.observe(row);
});
