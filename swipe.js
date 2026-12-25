// Rows that are swiped sideways on a phone or tablet: a thin line under the row, with an arrowhead at each end that has more and a light that glides that way. Only to look at
document.querySelectorAll('.swipe').forEach(box => {
  const row = box.firstElementChild, line = document.createElement('div');
  line.className = 'way'; line.setAttribute('aria-hidden', 'true');
  line.innerHTML = '<svg viewBox="0 0 8 12"><path d="M7 1L2 6l5 5"/></svg><i></i><svg viewBox="0 0 8 12"><path d="M1 1l5 5-5 5"/></svg>';
  box.append(line);
  const look = () => {
    const back = row.scrollLeft > 8, on = row.scrollLeft < row.scrollWidth - row.clientWidth - 8;
    line.classList.toggle('back', back); line.classList.toggle('on', on); line.hidden = !back && !on;
  };
  row.addEventListener('scroll', look, { passive: true });
  new ResizeObserver(look).observe(row); look();
});
