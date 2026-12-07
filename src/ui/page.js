// Shared behaviour for the reading pages: theme variables, Inky as a page guide, rows that arrive
// as they scroll in. Everything works without it; it only adds motion and the character.
import { applyThemeVars } from './theme.js';
import { Inspector } from './inspector.js';
import { prefersReducedMotion } from './util.js';

applyThemeVars();
const reduced = prefersReducedMotion();

/** Put Inky in every [data-inky] host. data-inky = pose, data-say = the line(s), split by "|". */
export function mountGuides() {
  for (const host of document.querySelectorAll('[data-inky]')) {
    const bot = new Inspector(host);
    bot.el.dataset.state = host.dataset.inky || 'hello';
    const lines = (host.dataset.say || '').split('|').filter(Boolean);
    bot.say.textContent = lines[0] || '';
    if (!lines.length) bot.say.hidden = true;
    let k = 0;
    host.addEventListener('click', () => {
      if (lines.length > 1) { k = (k + 1) % lines.length; bot.say.textContent = lines[k]; }
      bot.el.classList.remove('inky-react');
      void bot.el.offsetWidth;
      bot.el.classList.add('inky-react');
    });
    if (!reduced) setTimeout(() => bot.el.classList.add('inky-react'), 500);
  }
  if (reduced) return;
  const pupils = [...document.querySelectorAll('.inky-pupil')];
  window.addEventListener('pointermove', (e) => {
    for (const p of pupils) {
      const svg = p.ownerSVGElement;
      const r = svg.getBoundingClientRect();
      if (!r.width) continue;
      const ex = r.left + r.width * (66 / 140), ey = r.top + r.height * (68 / 150);
      const dx = e.clientX - ex, dy = e.clientY - ey, d = Math.hypot(dx, dy) || 1;
      const m = Math.min(4.2, d / 40);
      p.style.transform = `translate(${(dx / d) * m}px, ${(dy / d) * m}px)`;
    }
  }, { passive: true });
}

export function revealRows() {
  const rows = document.querySelectorAll('.row');
  if (reduced || !('IntersectionObserver' in window)) return;
  document.body.classList.add('js-ready');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  rows.forEach((r) => io.observe(r));
}
