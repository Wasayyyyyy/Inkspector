// Inky, the inspector: a small character who sits in the corner of the drawing well and acts out
// what the agents are doing. It is a caption, not a detector: it reads the model's phase and the
// adjudicator's tier and never touches the simulation (no RNG draws, no state).
//
// States: idle · print · scan · think · clear · review · high · busy (benchmark)
// Motion lives in css/app.css (.inky*); prefers-reduced-motion keeps the poses and drops the loops.

const SVG = `
<svg class="inky-svg" viewBox="0 0 140 150" aria-hidden="true" focusable="false">
  <ellipse class="inky-floor" cx="66" cy="142" rx="30" ry="4"/>
  <g class="inky-body">
    <!-- antenna: its light carries the verdict colour -->
    <g class="inky-antenna">
      <path d="M66 26 L66 12" stroke-width="3" stroke-linecap="round"/>
      <circle class="inky-bulb" cx="66" cy="9" r="5.5"/>
    </g>
    <!-- inspector's cap -->
    <path class="inky-cap" d="M30 40 C30 20 102 20 102 40 Z"/>
    <path class="inky-brim" d="M22 41 Q66 33 112 43 Q66 47 22 41 Z"/>
    <rect class="inky-band" x="33" y="34" width="66" height="5" rx="2"/>
    <!-- head and face screen -->
    <rect class="inky-head" x="24" y="38" width="84" height="64" rx="28"/>
    <rect class="inky-screen" x="33" y="48" width="66" height="44" rx="19"/>
    <g class="inky-brows">
      <path class="inky-brow-l" d="M43 53 L56 54" stroke-width="3" stroke-linecap="round"/>
      <path class="inky-brow-r" d="M76 54 L89 53" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g class="inky-eyes">
      <g class="inky-eye-l"><circle class="inky-sclera" cx="50" cy="68" r="10.5"/><g class="inky-pupil"><circle cx="51" cy="69" r="5.4"/><circle class="inky-glint" cx="53" cy="67" r="1.6"/></g></g>
      <g class="inky-eye-r"><circle class="inky-sclera" cx="82" cy="68" r="10.5"/><g class="inky-pupil"><circle cx="83" cy="69" r="5.4"/><circle class="inky-glint" cx="85" cy="67" r="1.6"/></g></g>
    </g>
    <circle class="inky-cheek" cx="40" cy="83" r="3.6"/>
    <circle class="inky-cheek" cx="92" cy="83" r="3.6"/>
    <path class="inky-mouth inky-m-smile" d="M61 83 Q66 88 71 83" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <path class="inky-mouth inky-m-flat" d="M62 85 L70 85" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <path class="inky-mouth inky-m-hmm" d="M61 86 Q64 83 67 85 T72 84" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <ellipse class="inky-mouth inky-m-o" cx="66" cy="85" rx="3" ry="3.6"/>
    <!-- body with a docket tag -->
    <rect class="inky-torso" x="42" y="102" width="48" height="32" rx="13"/>
    <rect class="inky-tag" x="55" y="109" width="22" height="13" rx="2"/>
    <path class="inky-tag-lines" d="M59 114 H73 M59 118 H69" stroke-width="1.6" stroke-linecap="round"/>
    <!-- left arm: a little wave -->
    <path class="inky-arm-l" d="M44 112 Q32 114 30 124" stroke-width="6" stroke-linecap="round" fill="none"/>
    <!-- right arm holds the magnifier; the whole group sweeps from the shoulder -->
    <g class="inky-glass">
      <path class="inky-arm-r" d="M88 112 Q100 110 106 102" stroke-width="6" stroke-linecap="round" fill="none"/>
      <path class="inky-handle" d="M106 102 L112 93" stroke-width="6" stroke-linecap="round"/>
      <circle class="inky-lens" cx="119" cy="81" r="13"/>
      <path class="inky-lens-glint" d="M111 77 Q113 71 119 70" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    </g>
  </g>
</svg>`;

const LINES = {
  idle: 'Ready when you are.',
  print: 'A new receipt!',
  scan: 'Looking closely…',
  think: 'Checking the maths…',
  clear: 'Looks honest to me.',
  review: 'Hmm. A human should check this.',
  high: 'That word was changed!',
  busy: 'Speed-reading receipts…',
};

export class Inspector {
  constructor(host) {
    this.el = document.createElement('div');
    this.el.className = 'inky';
    this.el.dataset.state = 'idle';
    this.el.setAttribute('aria-hidden', 'true'); // the narration line already says all of this
    this.el.innerHTML = `<p class="inky-say"></p>${SVG}`;
    this.say = this.el.querySelector('.inky-say');
    this.say.textContent = LINES.idle;
    host.appendChild(this.el);
    this.state = 'idle';
  }

  /** Map the model onto a pose. `tier` is the adjudicator's tier once phase 4 is reached. */
  update({ model, busy, tier }) {
    let s = 'idle';
    if (busy) s = 'busy';
    else if (model?.doc) {
      const p = model.phase;
      if (p >= 4 && tier) s = /high/i.test(tier) ? 'high' : /review/i.test(tier) ? 'review' : 'clear';
      else if (p === 3) s = 'think';
      else if (p === 2) s = 'scan';
      else s = 'print';
    }
    if (s === this.state) return;
    this.state = s;
    this.el.dataset.state = s;
    this.say.textContent = LINES[s];
    // restart the one-shot reaction (hop / tilt / shake) on every verdict
    this.el.classList.remove('inky-react');
    void this.el.offsetWidth;
    this.el.classList.add('inky-react');
  }
}
