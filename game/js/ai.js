// ai.js — the rival's mind. Its hand lies face-up on the table and its
// intent is announced before it acts, so every rival turn can be read,
// countered with the current ring, and planned around.

import { beats, counterCurrent, CURRENTS } from './deck.js';
import {
  attackDamage, canAttack, legalTargets, openLanes, playableCards,
} from './engine.js';

// rivalIntent(duel) -> what the rival is telegraphing: the current of the
// strongest card it could play next, and the counter that beats it.
export function rivalIntent(duel) {
  const foe = duel.foe;
  const affordable = foe.hand
    .filter((c) => c.cost <= Math.min(8, foe.maxEnergy + 1))
    .sort((a, b) => (b.cost - a.cost) || ((b.atk ?? 0) - (a.atk ?? 0)));
  const lead = affordable[0] ?? foe.hand[0];
  if (!lead) return { current: null, text: 'The rival is out of cards — fatigue is coming.' };
  const counter = counterCurrent(lead.current);
  return {
    current: lead.current,
    counter,
    cardName: lead.name,
    text: `Rival plans ${CURRENTS[lead.current].shape} ${CURRENTS[lead.current].name} `
      + `— counter with ${CURRENTS[counter].shape} ${CURRENTS[counter].name}!`,
  };
}

// scoreCreaturePlay(duel, card, lane) -> how much the rival wants this play:
// chain continuations, counter-current matchups and Guard placement win.
export function scoreCreaturePlay(duel, card, lane) {
  const you = duel.you;
  let score = card.atk * 2 + card.hp + card.cost;
  if (duel.chainCurrent === card.current) score += 4 + duel.chainCount * 2;
  const opposite = you.lanes[lane];
  if (opposite) {
    if (beats(card.current, opposite.current)) score += 5;
    if (beats(opposite.current, card.current)) score -= 3;
    if (card.atk >= opposite.hp) score += 3; // threatens a clean kill
  } else {
    score += 2; // an open lane is a road to your hero
  }
  if (card.keywords.includes('guard') && duel.foe.life <= 12) score += 6;
  if (card.keywords.includes('swift')) score += 2;
  if (card.onPlay === 'draw' || card.onPlay === 'energy') score += 2;
  return score;
}

// chooseCreaturePlay(duel) -> best {card, lane} the rival can afford, or null.
export function chooseCreaturePlay(duel) {
  const lanes = openLanes(duel.foe);
  if (lanes.length === 0) return null;
  let best = null;
  for (const card of playableCards(duel, 'foe')) {
    if (card.kind !== 'creature') continue;
    for (const lane of lanes) {
      const score = scoreCreaturePlay(duel, card, lane);
      if (!best || score > best.score) best = { card, lane, score };
    }
  }
  return best;
}

// chooseSpellPlay(duel) -> best {card, target} for the rival, or null.
// Removal goes to your biggest threat, healing only when hurt, draw early,
// freeze on a creature that would otherwise swing hard next turn.
export function chooseSpellPlay(duel) {
  const foe = duel.foe;
  const you = duel.you;
  const yourCreatures = you.lanes.filter(Boolean)
    .sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp));
  const foeCreatures = foe.lanes.filter(Boolean);
  for (const card of playableCards(duel, 'foe')) {
    if (card.kind !== 'spell') continue;
    if (card.effect === 'damage') {
      if (you.life <= card.amount) return { card, target: { kind: 'hero', side: 'you' } };
      const kill = yourCreatures.find((c) => c.hp <= card.amount && c.atk >= 3);
      if (kill) return { card, target: { kind: 'creature', card: kill, side: 'you' } };
      const big = yourCreatures.find((c) => c.atk >= 5);
      if (big && card.amount >= 4) return { card, target: { kind: 'creature', card: big, side: 'you' } };
    } else if (card.effect === 'sweep') {
      if (yourCreatures.length >= 2) return { card, target: null };
    } else if (card.effect === 'heal') {
      if (foe.life <= foe.maxLife - 9) return { card, target: null };
    } else if (card.effect === 'draw') {
      if (foe.hand.length <= 4) return { card, target: null };
    } else if (card.effect === 'freeze') {
      const threat = yourCreatures.find((c) => c.atk >= 4 && !c.exhausted);
      if (threat) return { card, target: { kind: 'creature', card: threat, side: 'you' } };
    } else if (card.effect === 'buff') {
      const ally = foeCreatures.sort((a, b) => b.hp - a.hp)[0];
      if (ally) return { card, target: { kind: 'creature', card: ally, side: 'foe' } };
    } else if (card.effect === 'ready') {
      const spent = foeCreatures.find((c) => c.exhausted && c.atk >= 3);
      if (spent) return { card, target: { kind: 'creature', card: spent, side: 'foe' } };
    }
  }
  return null;
}

// chooseAttack(duel, attacker) -> the rival's swing for one creature:
// lethal first, then favourable trades, then the hero through an open
// lane, then any trade that does not throw the creature away for nothing.
export function chooseAttack(duel, attacker) {
  if (!canAttack(attacker)) return null;
  const targets = legalTargets(duel, 'foe', attacker);
  const hero = targets.find((t) => t.kind === 'hero');
  if (hero && attackDamage(attacker, null) >= duel.you.life) return hero;
  let bestTrade = null;
  for (const t of targets) {
    if (t.kind !== 'creature') continue;
    const dmg = attackDamage(attacker, t.card.current);
    const back = attackDamage(t.card, attacker.current);
    const kills = dmg >= t.card.hp;
    const survives = back < attacker.hp;
    let score = dmg;
    if (kills) score += 6 + t.card.atk;
    if (kills && survives) score += 8;
    if (!kills && !survives) score -= 7;
    if (t.card.keywords.includes('guard')) score += 2;
    if (!bestTrade || score > bestTrade.score) bestTrade = { target: t, score, kills, survives };
  }
  if (bestTrade && bestTrade.kills) return bestTrade.target;
  if (hero) return hero;
  if (bestTrade && bestTrade.score > 0) return bestTrade.target;
  // A Guard blocks the hero: chip it rather than sit idle, unless the
  // swing is pure suicide into a much bigger wall.
  if (bestTrade && bestTrade.score > -4) return bestTrade.target;
  return null;
}

// planRivalTurn(duel) -> an ordered list of rival actions for the
// controller to animate one by one: spells and creatures interleaved by
// chain value, then every ready creature attacks.
export function planRivalTurn(duel) {
  const steps = [];
  // The controller re-plans after each step (the board changes), so this
  // returns just the next single action; see nextRivalAction.
  void steps;
  return nextRivalAction(duel);
}

// nextRivalAction(duel) -> one action: {type:'creature'|'spell'|'attack'|'done', ...}
export function nextRivalAction(duel) {
  const spell = chooseSpellPlay(duel);
  const creature = chooseCreaturePlay(duel);
  // Removal before deployment when it clears a lane; otherwise build first
  // so chain bonuses stack on creatures, then spend leftover energy.
  if (spell && spell.card.effect === 'damage' && spell.target?.kind === 'creature' && creature) {
    return { type: 'spell', ...spell };
  }
  // Counsel and recovery before deployment, or they rot in hand all duel.
  if (spell && ['draw', 'heal', 'sweep'].includes(spell.card.effect)) {
    return { type: 'spell', ...spell };
  }
  if (creature) return { type: 'creature', ...creature };
  if (spell) return { type: 'spell', ...spell };
  for (const attacker of duel.foe.lanes) {
    const target = attacker && chooseAttack(duel, attacker);
    if (target) return { type: 'attack', attacker, target };
  }
  return { type: 'done' };
}
