// Landing page motion: the headline assembles from receipt-mark icons, the hero line arrives word by
// word, the receipts fan out, and Inky watches the pointer. Without JS (or with reduced motion) the
// page is the same content, already in place.
import { Inspector } from './inspector.js';
import { prefersReducedMotion } from './util.js';

const ICONS = [
  '<circle cx="12" cy="12" r="8" fill="#1a63b8"/>',                                             // pixel
  '<rect x="5" y="5" width="14" height="14" fill="#c2489a"/>',                                  // type
  '<polygon points="12,3 21,20 3,20" fill="#00705a"/>',                                         // rule
  '<polygon points="12,3 21,20 3,20" fill="#f46a0c"/><text x="12" y="18" font-size="9" font-weight="700" text-anchor="middle" fill="#1b1930" font-family="monospace">1</text>', // delta
  '<circle cx="10" cy="10" r="6.5" fill="#e4ecf6" stroke="#1b1930" stroke-width="2.6"/><path d="M15 15l6 6" stroke="#1b1930" stroke-width="3.2" stroke-linecap="round"/>', // magnifier
  '<path d="M5 2h14v18l-2.3-1.6-2.4 1.6-2.3-1.6-2.3 1.6-2.4-1.6L5 20z" fill="#fffdf8" stroke="#1b1930" stroke-width="1.6"/><path d="M8 7h8M8 10.5h8M8 14h5" stroke="#1b1930" stroke-width="1.4"/>', // receipt
  '<rect x="3.5" y="6" width="17" height="12" fill="#fff0b8" stroke="#7d4600" stroke-width="2"/><path d="M7 12h10" stroke="#7d4600" stroke-width="2"/>', // stamp
  '<rect x="3" y="7" width="18" height="10" fill="none" stroke="#f46a0c" stroke-width="2.4"/>', // fault box
];

const reduced = prefersReducedMotion();

function kinetic(h1) {
  const text = h1.textContent;
  h1.setAttribute('aria-label', text);
  h1.textContent = '';
  let n = 0;
  for (const word of text.split(' ')) {
    const w = document.createElement('span');
    w.className = word === 'forged' ? 'k-word k-fault' : 'k-word';
    w.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const c = document.createElement('span');
      c.className = 'k-char';
      c.style.setProperty('--n', n);
      c.innerHTML = `<span class="k-glyph">${ch}</span><svg class="k-icon" viewBox="0 0 24 24">${ICONS[(n * 5 + 3) % ICONS.length]}</svg>`;
      w.appendChild(c);
      n++;
    }
    h1.appendChild(w);
    h1.appendChild(document.createTextNode(' '));
  }
  h1.style.setProperty('--count', n);
  if (reduced) { h1.classList.add('k-done'); return; }
  // icons pop in left to right, then each turns into its letter
  requestAnimationFrame(() => h1.classList.add('k-icons'));
  setTimeout(() => h1.classList.add('k-resolve'), 950);
  setTimeout(() => h1.classList.add('k-done'), 950 + n * 55 + 500);
}

function heroLine(p) {
  const items = [...p.querySelectorAll('.w, .sticker')];
  items.forEach((el, i) => el.style.setProperty('--d', `${1500 + i * 110}ms`));
}

function inky(perch) {
  const bot = new Inspector(perch);
  bot.el.classList.add('inky-landing');
  bot.el.dataset.state = 'hello';
  bot.say.textContent = "Hi! I'm Inky.";
  const lines = ["Hi! I'm Inky.", 'I check receipts.', 'Three clues, one word.', 'Want to see? Open the app.'];
  let k = 0;
  const pupils = bot.el.querySelectorAll('.inky-pupil');
  const svg = bot.el.querySelector('.inky-svg');

  if (!reduced) {
    // googly eyes follow the pointer (clamped to the white of the eye)
    window.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const ex = r.right - r.width * (66 / 140), ey = r.top + r.height * (68 / 150);
      const dx = e.clientX - ex, dy = e.clientY - ey;
      const d = Math.hypot(dx, dy) || 1;
      const m = Math.min(4.2, d / 40);
      for (const p of pupils) p.style.transform = `translate(${(-dx / d) * m}px, ${(dy / d) * m}px)`; // svg is mirrored
    }, { passive: true });
  }
  // a tap makes it hop and say the next line
  perch.addEventListener('click', () => {
    k = (k + 1) % lines.length;
    bot.say.textContent = lines[k];
    bot.el.classList.remove('inky-react');
    void bot.el.offsetWidth;
    bot.el.classList.add('inky-react');
  });
  if (!reduced) setTimeout(() => bot.el.classList.add('inky-react'), 1700);
  else bot.el.classList.add('inky-still');
}

const h1 = document.querySelector('.kinetic');
kinetic(h1);
heroLine(document.querySelector('.hero-line'));
// Inky stands on the headline, on top of "word.", with his glass turned towards "forged".
const perch = document.querySelector('.inky-perch');
(h1.querySelector('.k-word:last-of-type') || h1).appendChild(perch);
inky(perch);
document.body.classList.add('js-ready');
