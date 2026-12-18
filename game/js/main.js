// main.js — the controller: screens, selection, turns and input.
// Rules live in engine.js, the rival's choices in ai.js, drawing in
// render.js; this file wires them to clicks and keys and paces the show.

import { CURRENTS, RIVALS, makeCard, mulberry32 } from './deck.js';
import {
  beginTurn, canAttack, castSpell, chainBonusFor, legalTargets, newDuel,
  openLanes, playCreature, resolveAttack,
} from './engine.js';
import { nextRivalAction, rivalIntent } from './ai.js';
import { artSvg, burstSparks, cardElement, el, floatText, heroPlate } from './render.js';
import { ensureAudio, isMuted, setMuted, sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);

const campaign = { rivalIndex: 0, streak: 0, totalScore: 0, storm: false, attempt: 0 };
let duel = null;
let selection = null; // {type:'hand'|'attacker', card}
let busy = false; // rival is acting / animations are running
let speed = params.get('fast') ? 8 : 1;
let turnToken = 0;
const seenInHand = new Set();
let focusIndex = -1;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed));

// ---------- campaign flow ----------

// startCampaign(storm) -> fresh run at the first rival.
function startCampaign(storm) {
  campaign.rivalIndex = 0;
  campaign.streak = 0;
  campaign.totalScore = 0;
  campaign.storm = storm;
  campaign.attempt = 0;
  startDuel();
}

// startDuel() -> deal a duel against the current rival and show the table.
function startDuel() {
  turnToken += 1;
  const seed = baseSeed + campaign.rivalIndex * 7919 + campaign.attempt * 104729;
  duel = newDuel(campaign.rivalIndex, mulberry32(seed), campaign.storm);
  selection = null;
  busy = false;
  seenInHand.clear();
  $('title-screen').classList.add('hidden');
  $('end-screen').classList.add('hidden');
  beginTurn(duel, 'you');
  pushLog(`Duel ${campaign.rivalIndex + 1}: ${duel.rival.name}. “${duel.rival.taunt}”`);
  render();
  showBanner(`DUEL ${campaign.rivalIndex + 1} — ${duel.rival.name.toUpperCase()}`);
  sfx('turn');
}

// pushLog(text) -> add a line to the duel log.
function pushLog(text) {
  if (duel) duel.log.push(text);
}

// showBanner(text) -> the big centre announcement, briefly.
function showBanner(text) {
  const banner = $('banner');
  banner.textContent = text;
  banner.classList.remove('hidden');
  banner.style.animation = 'none';
  void banner.offsetWidth;
  banner.style.animation = '';
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => banner.classList.add('hidden'), 1400 / Math.min(speed, 2));
}

// ---------- rendering ----------

// render() -> redraw the whole table from duel state.
function render() {
  if (!duel) return;
  const { you, foe } = duel;
  const myTurn = duel.turn === 'you' && !busy && !duel.over;

  // Rival hero + face-up hand.
  const foeHero = $('foe-hero');
  foeHero.innerHTML = '';
  const heroTargetable = isHeroTargetable('foe');
  foeHero.appendChild(heroPlate(foe.name, duel.rival.title, foe.life, foe.maxLife,
    duel.rival.face, '#ff8a3d', {
      id: 'foe-plate', low: foe.life <= 8, targetable: heroTargetable,
      onClick: heroTargetable ? () => onHeroClicked('foe') : null,
    }));
  const foeHand = $('foe-hand');
  foeHand.innerHTML = '';
  for (const card of foe.hand) {
    foeHand.appendChild(cardElement(card, {
      size: 'foe',
      dimmed: card.cost > Math.min(8, foe.maxEnergy + 1),
      onClick: isCardTargetable(card) ? () => onCreatureClicked(card, 'foe') : null,
    }));
    const node = foeHand.lastChild;
    if (isCardTargetable(card)) node.classList.add('targetable');
  }
  $('foe-piles').innerHTML = pileHtml(foe);

  // Intent strip: the rival's announced plan.
  $('intent-text').textContent = duel.over ? '' : `⚠ ${rivalIntent(duel).text}`;

  // Lanes.
  const board = $('board');
  board.innerHTML = '';
  const laneNames = ['WEST LANE', 'CENTRE LANE', 'EAST LANE'];
  for (let lane = 0; lane < 3; lane += 1) {
    const laneEl = el('div', 'lane');
    laneEl.appendChild(boardSlot(foe.lanes[lane], 'foe', lane));
    laneEl.appendChild(el('div', 'lane-vs', `⚔ ${laneNames[lane]} ⚔`));
    laneEl.appendChild(boardSlot(you.lanes[lane], 'you', lane));
    board.appendChild(laneEl);
  }

  // Your hero + hand.
  const youHero = $('you-hero');
  youHero.innerHTML = '';
  youHero.appendChild(heroPlate('You', campaign.storm ? 'Storm duelist' : 'Calm duelist',
    you.life, you.maxLife, 'you', '#3fc6e8', { id: 'you-plate', low: you.life <= 8 }));
  const hand = $('your-hand');
  hand.innerHTML = '';
  you.hand.forEach((card, i) => {
    const playable = myTurn && card.cost <= you.energy
      && (card.kind === 'spell' || openLanes(you).length > 0);
    const node = cardElement(card, {
      size: 'hand', playable,
      selected: selection?.type === 'hand' && selection.card === card,
      dimmed: myTurn && !playable,
      hotkey: i + 1,
      onClick: () => onHandClicked(card),
    });
    if (!seenInHand.has(card.uid)) { node.classList.add('dealt'); seenInHand.add(card.uid); }
    hand.appendChild(node);
  });
  $('your-piles').innerHTML = pileHtml(you);

  renderRail(myTurn);
}

// pileHtml(who) -> deck and discard counts.
function pileHtml(who) {
  return `<span class="pile-ico">🂠</span><b>${who.deck.length}</b>deck`
    + `<br><span class="pile-ico">✦</span><b>${who.discard.length}</b>discard`;
}

// boardSlot(card, side, lane) -> one lane slot, empty or holding a creature.
function boardSlot(card, side, lane) {
  const slot = el('div', 'slot');
  slot.dataset.side = side;
  slot.dataset.lane = String(lane);
  if (!card) {
    const openForPlay = side === 'you' && selection?.type === 'hand'
      && selection.card.kind === 'creature' && duel.turn === 'you' && !busy;
    slot.classList.add('empty');
    if (openForPlay) {
      slot.classList.add('open-target');
      slot.textContent = '▼ PLAY HERE';
      slot.style.fontSize = '17px';
      slot.style.fontWeight = '900';
      slot.addEventListener('click', () => playSelectedCreature(lane));
    } else {
      slot.textContent = side === 'foe' ? '▲' : '●';
    }
    return slot;
  }
  const targetable = isCardTargetable(card);
  const allyTarget = selection?.type === 'hand' && selection.card.kind === 'spell'
    && ['buff', 'ready'].includes(selection.card.effect) && side === 'you';
  const node = cardElement(card, {
    size: 'board',
    selected: selection?.type === 'attacker' && selection.card === card,
    onClick: () => onCreatureClicked(card, side),
  });
  if (targetable) node.classList.add('targetable');
  if (allyTarget) node.classList.add('ally-target');
  if (side === 'you' && duel.turn === 'you' && !busy && canAttack(card) && !selection) {
    node.classList.add('can-attack');
  }
  slot.appendChild(node);
  return slot;
}

// renderRail(myTurn) -> meta, chain meter, energy, log, buttons.
function renderRail(myTurn) {
  const { you } = duel;
  $('duel-meta').innerHTML =
    `Rival <b>${campaign.rivalIndex + 1} / 3</b> · Round <b>${Math.max(1, duel.round)}</b><br>`
    + `Score <b>${campaign.totalScore + duel.score}</b> · Streak <b>${'🔥'.repeat(campaign.streak) || '—'}</b>`;
  const meter = $('chain-meter');
  meter.innerHTML = '';
  const cur = duel.chainCurrent ? CURRENTS[duel.chainCurrent] : null;
  for (let i = 0; i < 5; i += 1) {
    const pip = el('div', 'chain-pip' + (cur && i < duel.chainCount ? ' lit' : ''),
      cur && i < duel.chainCount ? cur.shape : '·');
    if (cur && i < duel.chainCount) {
      pip.style.background = cur.mid;
      pip.style.borderColor = cur.bright;
      pip.style.color = cur.bright;
    }
    meter.appendChild(pip);
  }
  $('chain-note').textContent = duel.chainCount >= 2
    ? `${cur.shape} ${cur.name} chain ×${duel.chainCount} — next ${cur.name} card gains +${duel.chainCount}!`
    : '2nd same-current card +1/+1 · 3rd +2/+2 …';
  const pips = $('energy-pips');
  pips.innerHTML = '';
  const slots = Math.max(you.maxEnergy, you.energy);
  for (let i = 0; i < slots; i += 1) {
    pips.appendChild(el('div', 'energy-pip' + (i < you.energy ? '' : ' spent')));
  }
  pips.appendChild(el('span', 'energy-count', `${you.energy}/${you.maxEnergy}`));
  $('log').innerHTML = duel.log.slice(-7).map((line) => `<div>${line}</div>`).join('');
  $('end-turn').disabled = !myTurn;
  $('end-turn').textContent = duel.turn === 'foe' || busy ? 'RIVAL IS PLAYING…' : 'END TURN ⏎';
}

// ---------- selection & player actions ----------

// isCardTargetable(card) -> can the current selection aim at this creature?
function isCardTargetable(card) {
  if (!selection || busy || duel.over) return false;
  if (selection.type === 'attacker') {
    return legalTargets(duel, 'you', selection.card)
      .some((t) => t.kind === 'creature' && t.card === card);
  }
  const spell = selection.card;
  if (spell.kind !== 'spell') return false;
  if (spell.effect === 'damage') return card.lane >= 0;
  if (spell.effect === 'freeze') return duel.foe.lanes.includes(card);
  if (spell.effect === 'buff' || spell.effect === 'ready') return duel.you.lanes.includes(card);
  return false;
}

// isHeroTargetable(side) -> can the current selection aim at that hero?
function isHeroTargetable(side) {
  if (!selection || busy || duel.over || side !== 'foe') return false;
  if (selection.type === 'attacker') {
    return legalTargets(duel, 'you', selection.card).some((t) => t.kind === 'hero');
  }
  return selection.card.kind === 'spell' && selection.card.effect === 'damage';
}

// onHandClicked(card) -> select a hand card, or cast an untargeted spell.
function onHandClicked(card) {
  ensureAudio();
  if (busy || duel.turn !== 'you' || duel.over) return;
  if (card.cost > duel.you.energy) { sfx('error'); pushLog(`Not enough energy for ${card.name} (needs ${card.cost}).`); render(); return; }
  if (card.kind === 'creature' && openLanes(duel.you).length === 0) {
    sfx('error'); pushLog('All three lanes are full — attack or wait.'); render(); return;
  }
  if (selection?.card === card) { selection = null; render(); return; }
  const untargeted = card.kind === 'spell'
    && ['heal', 'draw', 'sweep'].includes(card.effect);
  if (untargeted) { castPlayerSpell(card, null); return; }
  selection = { type: 'hand', card };
  sfx('select');
  const hint = card.kind === 'creature'
    ? `Choose a lane for ${card.name}.`
    : `Choose a target for ${card.name}.`;
  pushLog(hint);
  render();
}

// onCreatureClicked(card, side) -> attack with it, or aim at it.
function onCreatureClicked(card, side) {
  ensureAudio();
  if (busy || duel.turn !== 'you' || duel.over) return;
  if (selection?.type === 'attacker' && isCardTargetable(card)) {
    const attacker = selection.card;
    selection = null;
    playerAttack(attacker, { kind: 'creature', card });
    return;
  }
  if (selection?.type === 'hand' && isCardTargetable(card)) {
    const spell = selection.card;
    selection = null;
    castPlayerSpell(spell, { kind: 'creature', card, side });
    return;
  }
  if (side === 'you' && canAttack(card)) {
    selection = selection?.card === card ? null : { type: 'attacker', card };
    sfx('select');
    if (selection) pushLog(`${card.name} ready — choose what it hits.`);
    render();
  } else if (side === 'you' && card.exhausted) {
    pushLog(card.frozen ? `${card.name} is frozen.` : `${card.name} has already acted this turn.`);
    render();
  }
}

// onHeroClicked(side) -> strike the rival hero with the selection.
function onHeroClicked(side) {
  if (busy || duel.over) return;
  if (selection?.type === 'attacker' && side === 'foe') {
    const attacker = selection.card;
    selection = null;
    playerAttack(attacker, { kind: 'hero' });
  } else if (selection?.type === 'hand' && side === 'foe') {
    const spell = selection.card;
    selection = null;
    castPlayerSpell(spell, { kind: 'hero', side: 'foe' });
  }
}

// playSelectedCreature(lane) -> deploy the selected creature.
async function playSelectedCreature(lane) {
  const card = selection.card;
  selection = null;
  const bonus = chainBonusFor(duel, card);
  const events = playCreature(duel, 'you', card, lane);
  pushLog(`You play ${card.name}${bonus ? ` — chain +${bonus}/+${bonus}!` : '.'}`);
  render();
  animateCard(card.uid, 'just-played');
  sfx('play');
  if (duel.chainCount >= 2) sfx('chain', duel.chainCount - 1);
  await narrate(events, 'you');
  afterAction();
}

// castPlayerSpell(card, target) -> resolve one of your spells.
async function castPlayerSpell(card, target) {
  const bonus = chainBonusFor(duel, card);
  const events = castSpell(duel, 'you', card, target);
  pushLog(`You cast ${card.name}${bonus ? ` — chain +${bonus} effect!` : '.'}`);
  render();
  sfx(card.effect === 'heal' ? 'heal' : card.effect === 'freeze' ? 'freeze' : 'spell');
  if (duel.chainCount >= 2) sfx('chain', duel.chainCount - 1);
  await narrate(events, 'you');
  afterAction();
}

// playerAttack(attacker, target) -> your creature swings.
async function playerAttack(attacker, target) {
  busy = true;
  render();
  animateCard(attacker.uid, 'lunge-up');
  sfx('clash');
  await sleep(300);
  const events = resolveAttack(duel, 'you', attacker, target);
  pushLog(target.kind === 'hero'
    ? `${attacker.name} strikes ${duel.foe.name} directly!`
    : `${attacker.name} attacks ${target.card.name}.`);
  busy = false;
  render();
  await narrate(events, 'you');
  afterAction();
}

// afterAction() -> check for the end of the duel after any action.
function afterAction() {
  render();
  if (duel.over) finishDuel();
}

// narrate(events, side) -> floaters, shakes and sounds for engine events.
async function narrate(events, side) {
  for (const ev of events) {
    if (ev.type === 'clash') {
      animateCard(ev.defender.uid, 'shake');
      floatOnCard(ev.defender.uid, `-${ev.dmg}`);
      floatOnCard(ev.attacker.uid, `-${ev.back}`);
    } else if (ev.type === 'hitHero') {
      const plate = $(ev.side === 'you' ? 'foe-plate' : 'you-plate');
      if (plate) { plate.classList.add('shake'); floatText(plate, `-${ev.dmg}`); }
      sfx('heroHit');
    } else if (ev.type === 'spellHit' || ev.type === 'blast') {
      animateCard(ev.card.uid, 'shake');
      floatOnCard(ev.card.uid, `-${ev.dmg}`);
    } else if (ev.type === 'heal' || ev.type === 'leech') {
      const plate = $(side === 'you' ? 'you-plate' : 'foe-plate');
      if (plate) floatText(plate, `+${ev.amount}`, 'heal');
      sfx('heal');
    } else if (ev.type === 'freeze') {
      floatOnCard(ev.card.uid, '❄ FROZEN', 'info');
    } else if (ev.type === 'buff' || ev.type === 'ready') {
      floatOnCard(ev.card.uid, `+${ev.amount}`, 'heal');
    } else if (ev.type === 'rally') {
      showBanner('★ SUN HERALD RALLIES YOUR LANES');
    } else if (ev.type === 'draw') {
      sfx('deal');
    }
  }
  const fallen = duel.log.filter((l) => l.endsWith('falls.')).length;
  if (fallen) sfx('death');
  await sleep(240);
}

// animateCard(uid, className) -> add an animation class to a card node.
function animateCard(uid, className) {
  const node = document.querySelector(`.card[data-uid="${uid}"]`);
  if (node) node.classList.add(className);
}

// floatOnCard(uid, text, className) -> damage number over a card.
function floatOnCard(uid, text, className = '') {
  const node = document.querySelector(`.card[data-uid="${uid}"]`);
  if (node?.parentElement) floatText(node.parentElement, text, className);
}

// ---------- rival turn ----------

// endPlayerTurn() -> hand over to the rival and animate its whole turn.
async function endPlayerTurn() {
  if (busy || duel.turn !== 'you' || duel.over) return;
  ensureAudio();
  selection = null;
  busy = true;
  const token = turnToken;
  beginTurn(duel, 'foe');
  pushLog(`— ${duel.foe.name}'s turn —`);
  render();
  showBanner(`${duel.foe.name.toUpperCase()} PLAYS`);
  sfx('turn');
  await sleep(650);
  let guard = 0;
  while (!duel.over && guard < 24 && token === turnToken) {
    guard += 1;
    const action = nextRivalAction(duel);
    if (action.type === 'done') break;
    if (action.type === 'creature') {
      const bonus = chainBonusFor(duel, action.card);
      const events = playCreature(duel, 'foe', action.card, action.lane);
      pushLog(`${duel.foe.name} plays ${action.card.name}${bonus ? ` — chain +${bonus}/+${bonus}!` : '.'}`);
      render();
      animateCard(action.card.uid, 'just-played');
      sfx('play');
      if (duel.chainCount >= 2) sfx('chain', duel.chainCount - 1);
      await narrate(events, 'foe');
      await sleep(520);
    } else if (action.type === 'spell') {
      const events = castSpell(duel, 'foe', action.card, action.target);
      pushLog(`${duel.foe.name} casts ${action.card.name}.`);
      render();
      sfx(action.card.effect === 'heal' ? 'heal' : 'spell');
      await narrate(events, 'foe');
      await sleep(520);
    } else if (action.type === 'attack') {
      animateCard(action.attacker.uid, 'lunge-down');
      sfx('clash');
      await sleep(320);
      const events = resolveAttack(duel, 'foe', action.attacker, action.target);
      pushLog(action.target.kind === 'hero'
        ? `${action.attacker.name} strikes YOU directly!`
        : `${action.attacker.name} attacks your ${action.target.card.name}.`);
      render();
      await narrate(events, 'foe');
      await sleep(420);
    }
  }
  if (token !== turnToken) return;
  busy = false;
  if (duel.over) { render(); finishDuel(); return; }
  beginTurn(duel, 'you');
  pushLog(`— Your turn, round ${duel.round} —`);
  render();
  showBanner(`YOUR TURN · ROUND ${duel.round}`);
  sfx('turn');
  if (duel.over) finishDuel();
}

// ---------- duel end ----------

// finishDuel() -> victory/defeat screen with stats and the way onward.
function finishDuel() {
  if (duel.finished) return;
  duel.finished = true;
  selection = null;
  busy = false;
  render();
  const won = duel.over === 'win';
  const champion = won && campaign.rivalIndex === RIVALS.length - 1;
  if (won) {
    campaign.streak += 1;
    campaign.totalScore += duel.score + (campaign.storm ? 150 : 0);
  }
  $('end-kicker').textContent = champion
    ? 'THE VAULT IS YOURS'
    : won ? `RIVAL ${campaign.rivalIndex + 1} OF 3 DEFEATED` : 'THE CURRENT TURNS AGAINST YOU';
  const title = $('end-title');
  title.textContent = champion ? '🏆 CHAMPION!' : won ? '✦ VICTORY!' : '☠ DEFEAT';
  title.className = won ? 'win' : 'loss';
  $('end-blurb').textContent = champion
    ? `Three rivals down, streak intact. The Gilt Sovereign bows, the vault doors swing wide, and every current in the ring runs your way. Final score ${campaign.totalScore}.`
    : won
      ? `${duel.rival.name} yields the lane. Streak: ${campaign.streak} 🔥 — next, ${RIVALS[campaign.rivalIndex + 1].name}, ${RIVALS[campaign.rivalIndex + 1].title}, waits with ${RIVALS[campaign.rivalIndex + 1].life} life.`
      : `${duel.rival.name} holds the table at ${duel.foe.life} life. Read its face-up hand, counter its current, and chain harder — the rematch is yours to take.`;
  $('end-stats').innerHTML = [
    [campaign.totalScore + (won ? 0 : duel.score), 'SCORE'],
    [duel.damageDealt, 'DAMAGE DEALT'],
    [`×${Math.max(1, duel.bestChain)}`, 'BEST CHAIN'],
    [duel.round, 'ROUNDS'],
    [Math.max(0, duel.you.life), 'LIFE LEFT'],
  ].map(([num, lab]) => `<div class="stat-box"><div class="num">${num}</div><div class="lab">${lab}</div></div>`).join('');
  $('end-next').textContent = champion
    ? '▶ Play again — new run'
    : won ? `▶ Face ${RIVALS[campaign.rivalIndex + 1].name}` : '↻ Rematch this rival';
  setTimeout(() => {
    $('end-screen').classList.remove('hidden');
    if (won) {
      sfx('win');
      burstSparks($('end-screen'), '#ffd94d', 42);
      burstSparks($('end-screen'), '#3fc6e8', 26);
    } else sfx('loss');
  }, 650 / Math.min(speed, 2));
}

// onEndNext() -> advance the campaign, rematch, or start over.
function onEndNext() {
  ensureAudio();
  const won = duel.over === 'win';
  if (won && campaign.rivalIndex < RIVALS.length - 1) {
    campaign.rivalIndex += 1;
    campaign.attempt = 0;
    startDuel();
  } else if (won) {
    startCampaign(campaign.storm);
  } else {
    campaign.streak = 0;
    campaign.attempt += 1;
    startDuel();
  }
}

// ---------- input wiring ----------

$('start-calm').addEventListener('click', () => { ensureAudio(); sfx('turn'); startCampaign(false); });
$('start-storm').addEventListener('click', () => { ensureAudio(); sfx('turn'); startCampaign(true); });
$('end-next').addEventListener('click', onEndNext);
$('end-menu').addEventListener('click', () => {
  $('end-screen').classList.add('hidden');
  $('title-screen').classList.remove('hidden');
});
$('end-turn').addEventListener('click', endPlayerTurn);
$('help-btn').addEventListener('click', () => $('help-screen').classList.remove('hidden'));
$('help-close').addEventListener('click', () => $('help-screen').classList.add('hidden'));
$('mute-btn').addEventListener('click', toggleMute);
$('speed-btn').addEventListener('click', cycleSpeed);
$('restart-btn').addEventListener('click', () => { if (duel) { campaign.attempt += 1; startDuel(); } });
$('table').addEventListener('click', () => {
  if (selection && !busy) { selection = null; render(); }
});

// toggleMute() -> flip sound on/off and relabel the button.
function toggleMute() {
  setMuted(!isMuted());
  $('mute-btn').textContent = isMuted() ? '✕ Muted (M)' : '♪ Sound (M)';
  if (!isMuted()) sfx('select');
}

// cycleSpeed() -> 1× → 2× → 4× rival animation pace.
function cycleSpeed() {
  speed = speed >= 8 ? 1 : speed * 2;
  $('speed-btn').textContent = `» Speed ×${speed}`;
  sfx('select');
}

// focusables() -> currently clickable targets for arrow-key aiming.
function focusables() {
  return [...document.querySelectorAll(
    '#your-hand .card.playable, .card.can-attack, .card.targetable, .card.ally-target, .slot.open-target, .hero-plate.targetable',
  )];
}

document.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'h') { $('help-screen').classList.toggle('hidden'); return; }
  if (key === 'm') { toggleMute(); return; }
  if (!$('title-screen').classList.contains('hidden')) {
    if (key === 'enter' || key === ' ') { ev.preventDefault(); ensureAudio(); startCampaign(false); }
    return;
  }
  if (!$('end-screen').classList.contains('hidden')) {
    if (key === 'enter' || key === ' ') { ev.preventDefault(); onEndNext(); }
    return;
  }
  if (!duel || busy) return;
  if (key >= '1' && key <= '7') {
    const card = duel.you.hand[Number(key) - 1];
    if (card) onHandClicked(card);
  } else if (['q', 'w', 'e'].includes(key)) {
    const lane = ['q', 'w', 'e'].indexOf(key);
    if (selection?.type === 'hand' && selection.card.kind === 'creature'
      && !duel.you.lanes[lane]) playSelectedCreature(lane);
  } else if (key === ' ') {
    ev.preventDefault();
    endPlayerTurn();
  } else if (key === 'r') {
    campaign.attempt += 1;
    startDuel();
  } else if (key === 'escape') {
    selection = null;
    $('help-screen').classList.add('hidden');
    render();
  } else if (key === 'arrowright' || key === 'arrowleft' || key === 'arrowup' || key === 'arrowdown') {
    ev.preventDefault();
    const list = focusables();
    if (!list.length) return;
    focusIndex = (focusIndex + (key === 'arrowright' || key === 'arrowdown' ? 1 : -1) + list.length) % list.length;
    list.forEach((node, i) => node.style.outline = i === focusIndex ? '3px solid #fff' : '');
  } else if (key === 'enter') {
    const list = focusables();
    if (list[focusIndex]) { list[focusIndex].click(); focusIndex = -1; }
  }
});

// ---------- title fan & boot ----------

// buildTitleFan() -> four signature cards, one per current, on the title.
function buildTitleFan() {
  const fan = $('title-fan');
  for (const id of ['ashwing-roc', 'tidal-serpent', 'oldroot-giant', 'sun-herald']) {
    fan.appendChild(cardElement(makeCard(id), { size: 'fan' }));
  }
}
buildTitleFan();
if (speed > 1) $('speed-btn').textContent = `» Speed ×${speed}`;
void artSvg; // (hero faces use it through render.js)

// A read-only window for automated play-testing: state, never control.
window.__duelState = () => (duel ? {
  screen: !$('title-screen').classList.contains('hidden') ? 'title'
    : !$('end-screen').classList.contains('hidden') ? 'end' : 'duel',
  over: duel.over, turn: duel.turn, busy, round: duel.round,
  rivalIndex: campaign.rivalIndex, streak: campaign.streak,
  score: campaign.totalScore + (duel.finished && duel.over === 'win' ? 0 : duel.score),
  youLife: duel.you.life, foeLife: duel.foe.life,
  energy: duel.you.energy, maxEnergy: duel.you.maxEnergy,
  hand: duel.you.hand.map((c) => ({
    id: c.id, cost: c.cost, kind: c.kind, current: c.current,
    atk: c.atk, hp: c.hp, effect: c.effect, amount: c.amount, keywords: c.keywords,
  })),
  foeHand: duel.foe.hand.map((c) => c.id),
  yourLanes: duel.you.lanes.map((c) => c && {
    id: c.id, atk: c.atk + c.bonusAtk, hp: c.hp, exhausted: c.exhausted,
    current: c.current, keywords: c.keywords,
  }),
  foeLanes: duel.foe.lanes.map((c) => c && {
    id: c.id, atk: c.atk + c.bonusAtk, hp: c.hp, exhausted: c.exhausted,
    current: c.current, keywords: c.keywords,
  }),
  chain: duel.chainCount, chainCurrent: duel.chainCurrent,
  selected: selection ? selection.card.id : null,
} : { screen: 'title' });
window.__gameReady = true;
