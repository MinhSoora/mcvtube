// Tiny self-drawn controls. OBS's "Interact" window (CEF) cannot show native <select> popups or the
// colour picker, so the /obs panel uses these instead: everything is plain divs, buttons and text inputs.

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/** Dropdown: a button that opens an inline list. options: [{ value, label }]. */
export class Dropdown {
  constructor({ options = [], value = '', onChange = () => {} } = {}) {
    this.onChange = onChange;
    this.root = el('div', 'w-dd');
    this.btn = el('button', 'w-dd-btn'); this.btn.type = 'button';
    this.list = el('div', 'w-dd-list'); this.list.hidden = true;
    this.root.append(this.btn, this.list);
    this.btn.onclick = (e) => { e.stopPropagation(); this.toggle(); };
    document.addEventListener('click', (e) => { if (!this.root.contains(e.target)) this.toggle(false); });
    this.set(options, value);
  }
  /** Replace the options (and the selected value). */
  set(options, value = this.value) {
    this.options = options; this.value = value;
    this.list.innerHTML = '';
    for (const o of options) {
      const b = el('button', 'w-dd-opt', o.label); b.type = 'button';
      b.onclick = (e) => { e.stopPropagation(); this.select(o.value, true); this.toggle(false); };
      b.dataset.value = o.value;
      this.list.append(b);
    }
    this.render();
  }
  select(value, fire = false) { this.value = value; this.render(); if (fire) this.onChange(value); }
  render() {
    const cur = this.options.find((o) => o.value === this.value) || this.options[0];
    this.btn.textContent = (cur ? cur.label : '') + '  ▾';
    for (const b of this.list.children) b.classList.toggle('on', b.dataset.value === String(this.value));
  }
  toggle(open = this.list.hidden) { this.list.hidden = !open; this.root.classList.toggle('open', open); }
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const normHex = (s) => {
  const m = HEX.exec(String(s).trim());
  if (!m) return null;
  let h = m[1].toLowerCase();
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return '#' + h;
};

/** Hex colour field: a swatch, a text box (#rrggbb, validated) and a row of preset swatches. */
export class HexField {
  constructor({ value = '#00ff00', presets = ['#00ff00', '#0000ff', '#ff0000', '#ff00ff', '#000000', '#ffffff'], onChange = () => {} } = {}) {
    this.onChange = onChange;
    this.root = el('div', 'w-hex');
    const row = el('div', 'w-hex-row');
    this.swatch = el('span', 'w-hex-swatch');
    this.input = el('input', 'w-hex-input'); this.input.type = 'text'; this.input.maxLength = 7; this.input.spellcheck = false; this.input.placeholder = '#00ff00';
    row.append(this.swatch, this.input);
    const sw = el('div', 'w-hex-presets');
    for (const c of presets) {
      const b = el('button', 'w-hex-preset'); b.type = 'button'; b.style.background = c; b.title = c;
      b.onclick = () => this.set(c, true);
      sw.append(b);
    }
    this.root.append(row, sw);
    this.input.oninput = () => {
      const h = normHex(this.input.value);
      this.input.classList.toggle('bad', !h);
      if (h) { this.value = h; this.swatch.style.background = h; this.onChange(h); }
    };
    this.set(value);
  }
  set(hex, fire = false) {
    const h = normHex(hex); if (!h) return;
    this.value = h; this.input.value = h; this.input.classList.remove('bad'); this.swatch.style.background = h;
    if (fire) this.onChange(h);
  }
}

/** Labelled row helper. */
export function field(label, ...children) {
  const row = el('div', 'w-field');
  row.append(el('label', 'w-label', label), ...children);
  return row;
}
export { el };
