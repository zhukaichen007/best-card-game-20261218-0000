// render.js — drawing the table: original geometric creature art as
// inline SVG, big legible cards, hero plates and floating damage numbers.
// Everything is DOM + CSS so cards can slide, flip, lunge and shake.

import { CURRENTS } from './deck.js';

// artSvg(art, colour) -> a small original silhouette per creature/spell,
// built from plain shapes. viewBox is 100x72.
export function artSvg(art, colour) {
  const c = colour;
  const shapes = {
    fox: `<path d="M18 58 L30 22 L44 40 L58 18 L66 44 L86 58 L62 66 L34 66 Z" fill="${c}"/><circle cx="52" cy="46" r="4" fill="#14100c"/><path d="M86 58 L96 44 L92 66 Z" fill="${c}" opacity=".7"/>`,
    imp: `<circle cx="50" cy="40" r="20" fill="${c}"/><path d="M34 26 L24 6 L44 18 Z M66 26 L76 6 L56 18 Z" fill="${c}"/><circle cx="43" cy="38" r="3.5" fill="#14100c"/><circle cx="57" cy="38" r="3.5" fill="#14100c"/><path d="M40 52 Q50 58 60 52" stroke="#14100c" stroke-width="3" fill="none"/>`,
    tortoise: `<path d="M12 56 Q16 26 50 24 Q84 26 88 56 Z" fill="${c}"/><path d="M30 30 L44 46 L30 54 Z M58 28 L70 44 L56 54 Z" fill="#14100c" opacity=".28"/><circle cx="90" cy="50" r="8" fill="${c}"/><rect x="20" y="56" width="10" height="9" fill="${c}"/><rect x="68" y="56" width="10" height="9" fill="${c}"/>`,
    roc: `<path d="M50 44 L8 16 L26 50 L6 44 L34 64 L50 56 L66 64 L94 44 L74 50 L92 16 Z" fill="${c}"/><circle cx="50" cy="40" r="9" fill="${c}"/><path d="M57 38 L70 42 L57 47 Z" fill="#f4c542"/>`,
    bolt: `<path d="M56 4 L26 42 L46 42 L38 68 L74 28 L52 28 Z" fill="${c}"/>`,
    surge: `<path d="M50 66 Q22 48 30 24 Q38 44 46 34 Q44 14 58 4 Q56 24 66 30 Q80 20 76 44 Q84 58 66 66 Z" fill="${c}"/>`,
    eel: `<path d="M8 48 Q30 20 50 40 Q70 60 92 30 L96 44 Q72 74 48 54 Q26 36 12 60 Z" fill="${c}"/><circle cx="86" cy="36" r="3.5" fill="#0b1620"/>`,
    crab: `<ellipse cx="50" cy="46" rx="26" ry="17" fill="${c}"/><circle cx="18" cy="28" r="12" fill="${c}"/><circle cx="82" cy="28" r="12" fill="${c}"/><circle cx="42" cy="34" r="3.5" fill="#0b1620"/><circle cx="58" cy="34" r="3.5" fill="#0b1620"/><path d="M28 58 L14 68 M72 58 L86 68" stroke="${c}" stroke-width="6"/>`,
    serpent: `<path d="M14 62 Q14 30 40 34 Q66 38 62 20 L76 8 L74 26 Q88 34 84 52 Q80 68 58 66 L84 66 L84 70 L20 70 Z" fill="${c}"/><circle cx="70" cy="18" r="3" fill="#0b1620"/>`,
    diver: `<circle cx="50" cy="24" r="13" fill="${c}"/><path d="M38 38 L62 38 L68 66 L32 66 Z" fill="${c}" opacity=".85"/><circle cx="50" cy="52" r="8" fill="#fff8e6"/><circle cx="50" cy="24" r="6" fill="#bfe9ff"/>`,
    rain: `<ellipse cx="50" cy="26" rx="30" ry="15" fill="${c}"/><path d="M30 48 L26 62 M50 48 L46 62 M70 48 L66 62" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`,
    wave: `<path d="M6 58 Q6 26 40 20 Q74 14 78 38 Q80 54 64 52 Q52 50 56 38 Q44 34 36 46 Q28 60 44 62 L94 62 L94 68 L6 68 Z" fill="${c}"/>`,
    cub: `<circle cx="34" cy="22" r="10" fill="${c}"/><circle cx="66" cy="22" r="10" fill="${c}"/><circle cx="50" cy="42" r="24" fill="${c}"/><circle cx="41" cy="40" r="3.5" fill="#101a0c"/><circle cx="59" cy="40" r="3.5" fill="#101a0c"/><ellipse cx="50" cy="52" rx="8" ry="6" fill="#101a0c" opacity=".35"/>`,
    boar: `<ellipse cx="48" cy="44" rx="32" ry="20" fill="${c}"/><path d="M26 30 L20 12 L36 24 M46 26 L44 8 L56 22 M66 30 L70 12 L78 28" fill="${c}"/><circle cx="76" cy="44" r="13" fill="${c}"/><circle cx="80" cy="42" r="3" fill="#101a0c"/><path d="M86 52 L96 46 L88 58 Z" fill="#fff8e6"/>`,
    giant: `<rect x="42" y="30" width="16" height="38" fill="${c}"/><circle cx="50" cy="22" r="16" fill="${c}"/><path d="M42 40 L16 24 M58 40 L84 24" stroke="${c}" stroke-width="9" stroke-linecap="round"/><circle cx="44" cy="20" r="3" fill="#101a0c"/><circle cx="56" cy="20" r="3" fill="#101a0c"/>`,
    moth: `<ellipse cx="28" cy="34" rx="22" ry="15" fill="${c}" transform="rotate(-24 28 34)"/><ellipse cx="72" cy="34" rx="22" ry="15" fill="${c}" transform="rotate(24 72 34)"/><ellipse cx="50" cy="44" rx="8" ry="20" fill="${c}"/><path d="M46 26 Q36 10 26 8 M54 26 Q64 10 74 8" stroke="${c}" stroke-width="4" fill="none"/>`,
    snare: `<path d="M14 64 Q30 20 50 44 Q70 68 86 24" stroke="${c}" stroke-width="7" fill="none"/><path d="M30 38 L22 26 M56 52 L50 38 M76 40 L84 28" stroke="${c}" stroke-width="5"/>`,
    sprout: `<path d="M50 68 L50 38" stroke="${c}" stroke-width="7"/><path d="M50 40 Q28 40 24 16 Q48 18 50 40 Z M50 34 Q72 34 76 10 Q52 12 50 34 Z" fill="${c}"/>`,
    sprite: `<circle cx="50" cy="42" r="22" fill="${c}"/><circle cx="50" cy="42" r="15" fill="none" stroke="#5c3d05" stroke-width="3" opacity=".5"/><path d="M50 32 L54 40 L62 40 L56 46 L58 54 L50 49 L42 54 L44 46 L38 40 L46 40 Z" fill="#5c3d05" opacity=".65"/>`,
    knight: `<path d="M50 6 L72 16 L72 42 Q72 60 50 68 Q28 60 28 42 L28 16 Z" fill="${c}"/><rect x="38" y="28" width="24" height="6" fill="#241a04"/><path d="M50 38 L50 58" stroke="#241a04" stroke-width="5"/>`,
    herald: `<circle cx="50" cy="30" r="15" fill="${c}"/><path d="M50 4 L54 16 M26 12 L36 20 M74 12 L64 20 M18 32 L30 32 M82 32 L70 32" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M36 68 L44 46 L56 46 L64 68 Z" fill="${c}"/>`,
    owl: `<ellipse cx="50" cy="42" rx="24" ry="27" fill="${c}"/><circle cx="40" cy="36" r="9" fill="#fff8e6"/><circle cx="60" cy="36" r="9" fill="#fff8e6"/><circle cx="40" cy="36" r="4" fill="#241a04"/><circle cx="60" cy="36" r="4" fill="#241a04"/><path d="M45 48 L55 48 L50 56 Z" fill="#f4c542"/>`,
    insight: `<path d="M50 8 L58 34 L84 36 L63 52 L70 68 L50 58 L30 68 L37 52 L16 36 L42 34 Z" fill="${c}"/><circle cx="50" cy="40" r="7" fill="#fff8e6"/>`,
    wind: `<path d="M10 30 Q44 18 66 30 Q82 38 74 50 Q68 58 58 52 M10 50 Q36 42 52 48" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/>`,
    wisp: `<path d="M50 6 Q76 34 68 52 Q62 66 50 58 Q38 66 32 52 Q24 34 50 6 Z" fill="${c}"/><circle cx="43" cy="42" r="4" fill="#0b1620"/><circle cx="57" cy="42" r="4" fill="#0b1620"/>`,
    keeper: `<path d="M30 68 L36 30 L50 12 L64 30 L70 68 Z" fill="${c}"/><circle cx="50" cy="34" r="11" fill="#1a0d06"/><circle cx="46" cy="33" r="2.6" fill="#ffb35c"/><circle cx="54" cy="33" r="2.6" fill="#ffb35c"/>`,
    sovereign: `<path d="M22 30 L34 12 L46 26 L50 8 L54 26 L66 12 L78 30 L74 44 L26 44 Z" fill="${c}"/><circle cx="50" cy="56" r="13" fill="${c}"/><circle cx="45" cy="54" r="2.6" fill="#241a04"/><circle cx="55" cy="54" r="2.6" fill="#241a04"/>`,
    you: `<circle cx="50" cy="30" r="16" fill="${c}"/><path d="M26 68 Q30 48 50 48 Q70 48 74 68 Z" fill="${c}"/><path d="M34 18 L50 6 L66 18 L60 26 L50 18 L40 26 Z" fill="#f4c542"/>`,
  };
  return `<svg viewBox="0 0 100 72" aria-hidden="true">${shapes[art] ?? shapes.sprite}</svg>`;
}

// keywordLabel(keyword -> short badge text shown on the card.
export function keywordLabel(keyword) {
  return { guard: '⛨ GUARD', swift: '» SWIFT', leech: '♥ LEECH', blast: '✳ BLAST' }[keyword] ?? keyword.toUpperCase();
}

// cardElement(card, opts) -> the DOM node for one card. opts: {size,
// playable, selected, dimmed, faceDown, onClick, hotkey}
export function cardElement(card, opts = {}) {
  const cur = CURRENTS[card.current];
  const el = document.createElement('div');
  el.className = `card cur-${card.current} size-${opts.size ?? 'hand'}`
    + (opts.playable ? ' playable' : '')
    + (opts.selected ? ' selected' : '')
    + (opts.dimmed ? ' dimmed' : '')
    + (card.exhausted ? ' exhausted' : '')
    + (card.frozen ? ' frozen' : '');
  el.dataset.uid = String(card.uid);
  el.style.setProperty('--deep', cur.deep);
  el.style.setProperty('--mid', cur.mid);
  el.style.setProperty('--bright', cur.bright);
  el.style.setProperty('--ink', cur.ink);
  const hurt = card.kind === 'creature' && card.hp < card.maxHp;
  const stats = card.kind === 'creature'
    ? `<div class="stat atk" title="Attack"><span class="stat-ico">⚔</span>${card.atk + card.bonusAtk}</div>
       <div class="stat hp${hurt ? ' hurt' : ''}" title="Health"><span class="stat-ico">♥</span>${card.hp}</div>`
    : `<div class="stat spell-tag">✦ SPELL</div>`;
  const badges = card.keywords.map((k) => `<span class="kw">${keywordLabel(k)}</span>`).join('');
  el.innerHTML = `
    <div class="card-top">
      <div class="cost" title="Energy cost">${card.cost}</div>
      <div class="card-name">${card.name}</div>
      <div class="shape" title="${cur.name}">${cur.shape}</div>
    </div>
    <div class="card-art">${artSvg(card.art, cur.bright)}</div>
    <div class="card-mid"><span class="current-name">${cur.shape} ${cur.name}</span>${badges}</div>
    <div class="card-text">${card.text}</div>
    <div class="card-stats">${stats}</div>
    ${opts.hotkey ? `<div class="hotkey">${opts.hotkey}</div>` : ''}
    ${card.chainBonus ? `<div class="chain-tag">CHAIN +${card.chainBonus}</div>` : ''}
    ${card.frozen ? '<div class="frozen-tag">❄ FROZEN</div>' : ''}`;
  if (opts.onClick) {
    el.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onClick(card, ev); });
  }
  return el;
}

// heroPlate(name, title, life, maxLife, face, colour, opts) -> hero panel.
export function heroPlate(name, title, life, maxLife, face, colour, opts = {}) {
  const el = document.createElement('div');
  el.className = 'hero-plate' + (opts.targetable ? ' targetable' : '')
    + (opts.low ? ' low' : '');
  el.id = opts.id ?? '';
  const pct = Math.max(0, Math.min(100, (life / maxLife) * 100));
  el.innerHTML = `
    <div class="hero-face">${artSvg(face, colour)}</div>
    <div class="hero-info">
      <div class="hero-name">${name}</div>
      <div class="hero-title">${title}</div>
      <div class="life-bar"><div class="life-fill" style="width:${pct}%"></div></div>
    </div>
    <div class="hero-life"><span class="heart">♥</span>${Math.max(0, life)}</div>`;
  if (opts.onClick) el.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onClick(ev); });
  return el;
}

// floatText(parent, text, className) -> a rising damage/heal number.
export function floatText(parent, text, className = '') {
  const el = document.createElement('div');
  el.className = `float-text ${className}`;
  el.textContent = text;
  parent.appendChild(el);
  setTimeout(() => el.remove(), 1250);
  return el;
}

// burstSparks(parent, colour, count) -> a little particle celebration.
export function burstSparks(parent, colour = '#ffd94d', count = 26) {
  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    spark.style.background = colour;
    spark.style.left = `${18 + Math.random() * 64}%`;
    spark.style.top = `${55 + Math.random() * 20}%`;
    spark.style.setProperty('--dx', `${(Math.random() - 0.5) * 340}px`);
    spark.style.setProperty('--dy', `${-120 - Math.random() * 260}px`);
    spark.style.animationDelay = `${Math.random() * 0.35}s`;
    parent.appendChild(spark);
    setTimeout(() => spark.remove(), 2200);
  }
}

// el(tag, className, html) -> tiny element builder for the controller.
export function el(tag, className, html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}
