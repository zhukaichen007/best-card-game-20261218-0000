// engine.js — the rules of the duel: turns, energy, chains, combat.
// The renderer and the rival both ask this module what is legal; neither
// invents its own rules, so the table can never disagree with itself.

import { beats, buildDeck, PLAYER_DECK, RIVAL_DECKS, RIVALS } from './deck.js';

export const LANES = 3;
export const HAND_LIMIT = 7;
export const MAX_ENERGY = 8;

// newDuelist(name, life, deck) -> one side of the table.
export function newDuelist(name, life, deck) {
  return {
    name, life, maxLife: life,
    deck, hand: [], discard: [],
    lanes: [null, null, null],
    energy: 0, maxEnergy: 2, fatigue: 0,
  };
}

// newDuel(rivalIndex, rng, storm) -> a fresh duel against one rival.
// Storm difficulty gives the rival +6 life and a head start on energy.
export function newDuel(rivalIndex, rng, storm) {
  const rival = RIVALS[rivalIndex];
  const you = newDuelist('You', 30, buildDeck(PLAYER_DECK, rng));
  const foe = newDuelist(rival.name, rival.life + (storm ? 6 : 0),
    buildDeck(RIVAL_DECKS[rivalIndex], rng));
  const duel = {
    rivalIndex, rival, storm: !!storm, you, foe,
    round: 0, turn: 'you', phase: 'play',
    chainCurrent: null, chainCount: 0,
    score: 0, damageDealt: 0, bestChain: 0, cardsPlayed: 0,
    over: null, log: [],
  };
  drawCards(duel, you, 5);
  drawCards(duel, foe, 5);
  return duel;
}

// drawCards(duel, who, n) -> draw n, burning overflow, fatigue when empty.
export function drawCards(duel, who, n) {
  const drawn = [];
  for (let i = 0; i < n; i += 1) {
    if (who.deck.length === 0) {
      who.fatigue += 1;
      who.life -= who.fatigue;
      duel.log.push(`${who.name} reaches for an empty deck — fatigue ${who.fatigue}.`);
      checkEnd(duel);
      continue;
    }
    const card = who.deck.pop();
    if (who.hand.length >= HAND_LIMIT) {
      who.discard.push(card);
      duel.log.push(`${who.name}'s hand is full; ${card.name} burns away.`);
    } else {
      who.hand.push(card);
      drawn.push(card);
    }
  }
  return drawn;
}

// beginTurn(duel, side) -> refill energy, ready creatures, draw, reset chain.
export function beginTurn(duel, side) {
  const who = duel[side];
  if (side === 'you') duel.round += 1;
  who.maxEnergy = Math.min(MAX_ENERGY, who.maxEnergy + 1);
  who.energy = who.maxEnergy;
  for (const c of who.lanes) {
    if (!c) continue;
    c.exhausted = false;
    c.justPlayed = false;
    c.bonusAtk = 0;
    if (c.frozen) { c.exhausted = true; c.frozen = false; c.wasFrozen = true; }
  }
  duel.chainCurrent = null;
  duel.chainCount = 0;
  duel.turn = side;
  if (duel.round > 1 || side === 'foe') drawCards(duel, who, 1);
  checkEnd(duel);
}

// chainBonusFor(duel, card) -> +N/+N (or +N effect) if this card continues
// the current chain: the 2nd same-current card in a turn gains +1, the
// 3rd +2, and so on. Switching currents breaks the chain back to zero.
export function chainBonusFor(duel, card) {
  return duel.chainCurrent === card.current ? duel.chainCount : 0;
}

// noteChain(duel, card) -> record a played card in the chain meter.
export function noteChain(duel, card) {
  if (duel.chainCurrent === card.current) duel.chainCount += 1;
  else { duel.chainCurrent = card.current; duel.chainCount = 1; }
  if (duel.turn === 'you') {
    duel.bestChain = Math.max(duel.bestChain, duel.chainCount);
    if (duel.chainCount >= 2) duel.score += duel.chainCount * 10;
  }
}

// playableCards(duel, side) -> hand cards the side can afford right now.
export function playableCards(duel, side) {
  const who = duel[side];
  return who.hand.filter((c) => c.cost <= who.energy);
}

// openLanes(who) -> lane indexes with no creature standing in them.
export function openLanes(who) {
  return who.lanes.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
}

// playCreature(duel, side, card, lane) -> put a creature into a lane,
// applying chain bonus and its on-play gift. Returns an event summary.
export function playCreature(duel, side, card, lane) {
  const who = duel[side];
  const foe = duel[side === 'you' ? 'foe' : 'you'];
  who.energy -= card.cost;
  who.hand = who.hand.filter((c) => c !== card);
  const bonus = chainBonusFor(duel, card);
  card.chainBonus = bonus;
  card.atk += bonus;
  card.hp += bonus;
  card.maxHp += bonus;
  card.lane = lane;
  card.justPlayed = true;
  card.exhausted = !card.keywords.includes('swift');
  who.lanes[lane] = card;
  noteChain(duel, card);
  if (side === 'you') duel.cardsPlayed += 1;
  const events = [{ type: 'play', side, card, lane, bonus }];
  if (card.onPlay === 'draw') {
    drawCards(duel, who, 1);
    events.push({ type: 'draw', side });
  } else if (card.onPlay === 'energy') {
    who.energy += 1;
    events.push({ type: 'energy', side });
  } else if (card.onPlay === 'rally') {
    for (const ally of who.lanes) {
      if (ally && ally !== card) { ally.atk += 1; ally.hp += 1; ally.maxHp += 1; }
    }
    events.push({ type: 'rally', side });
  }
  void foe;
  checkEnd(duel);
  return events;
}

// legalTargets(duel, side, attacker) -> what a creature may attack:
// rival creatures (Guards first, if any stand), or the rival hero when
// its own lane is unopposed and no Guard bars the way.
export function legalTargets(duel, side, attacker) {
  const foe = duel[side === 'you' ? 'foe' : 'you'];
  const guards = foe.lanes.filter((c) => c && c.keywords.includes('guard'));
  const targets = [];
  if (guards.length > 0) {
    for (const g of guards) targets.push({ kind: 'creature', card: g });
    return targets;
  }
  for (const c of foe.lanes) if (c) targets.push({ kind: 'creature', card: c });
  if (!foe.lanes[attacker.lane]) targets.push({ kind: 'hero' });
  return targets;
}

// canAttack(card) -> ready, alive and not frozen out of this turn.
export function canAttack(card) {
  return !!card && !card.exhausted && card.hp > 0;
}

// attackDamage(attacker, defenderCurrent) -> attack plus the ring bonus.
export function attackDamage(attacker, defenderCurrent) {
  const edge = defenderCurrent && beats(attacker.current, defenderCurrent) ? 1 : 0;
  return attacker.atk + attacker.bonusAtk + edge;
}

// resolveAttack(duel, side, attacker, target) -> swing, trade, leech, blast.
// Creatures deal damage to each other at the same time; a hero takes the
// full blow. Returns events for animation and the log.
export function resolveAttack(duel, side, attacker, target) {
  const who = duel[side];
  const foe = duel[side === 'you' ? 'foe' : 'you'];
  attacker.exhausted = true;
  const events = [];
  if (target.kind === 'hero') {
    const dmg = attackDamage(attacker, null);
    foe.life -= dmg;
    events.push({ type: 'hitHero', side, attacker, dmg });
    if (side === 'you') { duel.damageDealt += dmg; duel.score += dmg * 5; }
    if (attacker.keywords.includes('leech')) {
      who.life = Math.min(who.maxLife, who.life + dmg);
      events.push({ type: 'leech', side, amount: dmg });
    }
  } else {
    const defender = target.card;
    const dmg = attackDamage(attacker, defender.current);
    const back = attackDamage(defender, attacker.current);
    // Overflow: damage beyond what fells the defender spills onto its hero,
    // so a huge creature is never fully walled by a tiny one.
    const overflow = Math.min(3, Math.max(0, dmg - defender.hp));
    defender.hp -= dmg;
    attacker.hp -= back;
    events.push({ type: 'clash', side, attacker, defender, dmg, back });
    if (overflow > 0) {
      foe.life -= overflow;
      events.push({ type: 'hitHero', side, attacker, dmg: overflow, overflow: true });
      if (side === 'you') { duel.damageDealt += overflow; duel.score += overflow * 5; }
    }
    if (side === 'you') duel.score += dmg * 2;
    if (attacker.keywords.includes('leech') && dmg > 0) {
      who.life = Math.min(who.maxLife, who.life + dmg);
      events.push({ type: 'leech', side, amount: dmg });
    }
  }
  if (attacker.keywords.includes('blast')) {
    for (const lane of [attacker.lane - 1, attacker.lane + 1]) {
      const bystander = foe.lanes[lane];
      if (bystander) {
        bystander.hp -= 1;
        events.push({ type: 'blast', side, card: bystander, dmg: 1 });
      }
    }
  }
  sweepDead(duel);
  checkEnd(duel);
  return events;
}

// castSpell(duel, side, card, target) -> resolve a spell. Target is
// {kind:'hero'|'creature', card?, side} for aimed spells, null otherwise.
export function castSpell(duel, side, card, target) {
  const who = duel[side];
  const foe = duel[side === 'you' ? 'foe' : 'you'];
  who.energy -= card.cost;
  who.hand = who.hand.filter((c) => c !== card);
  who.discard.push(card);
  const bonus = chainBonusFor(duel, card);
  const amount = card.amount + bonus;
  noteChain(duel, card);
  if (side === 'you') duel.cardsPlayed += 1;
  const events = [{ type: 'spell', side, card, bonus }];
  if (card.effect === 'damage' && target) {
    if (target.kind === 'hero') {
      const victim = duel[target.side];
      victim.life -= amount;
      events.push({ type: 'hitHero', side, attacker: card, dmg: amount, spell: true });
      if (side === 'you' && target.side === 'foe') {
        duel.damageDealt += amount; duel.score += amount * 5;
      }
    } else {
      target.card.hp -= amount;
      events.push({ type: 'spellHit', side, card: target.card, dmg: amount });
    }
  } else if (card.effect === 'sweep') {
    for (const c of foe.lanes) {
      if (c) { c.hp -= amount; events.push({ type: 'spellHit', side, card: c, dmg: amount }); }
    }
  } else if (card.effect === 'heal') {
    who.life = Math.min(who.maxLife, who.life + amount);
    events.push({ type: 'heal', side, amount });
  } else if (card.effect === 'draw') {
    drawCards(duel, who, amount);
    events.push({ type: 'draw', side });
  } else if (card.effect === 'freeze' && target?.card) {
    target.card.frozen = true;
    target.card.exhausted = true;
    events.push({ type: 'freeze', side, card: target.card });
  } else if (card.effect === 'buff' && target?.card) {
    target.card.atk += amount;
    target.card.hp += amount;
    target.card.maxHp += amount;
    events.push({ type: 'buff', side, card: target.card, amount });
  } else if (card.effect === 'ready' && target?.card) {
    target.card.exhausted = false;
    target.card.bonusAtk += amount;
    events.push({ type: 'ready', side, card: target.card, amount });
  }
  sweepDead(duel);
  checkEnd(duel);
  return events;
}

// sweepDead(duel) -> move fallen creatures to their owner's discard.
export function sweepDead(duel) {
  for (const side of ['you', 'foe']) {
    const who = duel[side];
    who.lanes = who.lanes.map((c) => {
      if (c && c.hp <= 0) {
        who.discard.push(c);
        duel.log.push(`${c.name} falls.`);
        return null;
      }
      return c;
    });
  }
}

// checkEnd(duel) -> set duel.over when a hero's life runs out.
export function checkEnd(duel) {
  if (duel.over) return duel.over;
  if (duel.foe.life <= 0 && duel.you.life > 0) duel.over = 'win';
  else if (duel.you.life <= 0) duel.over = 'loss';
  if (duel.over === 'win') duel.score += 200 + duel.you.life * 10;
  return duel.over;
}

// boardPower(who) -> rough strength of a side's standing creatures.
export function boardPower(who) {
  return who.lanes.reduce((sum, c) => sum + (c ? c.atk + c.hp : 0), 0);
}
