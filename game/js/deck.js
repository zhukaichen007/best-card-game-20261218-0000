// deck.js — the four currents, the card catalogue and deck building
// for Tide & Ember, a lane-duelling card game.
//
// Every card belongs to one current. Currents beat each other in a ring:
// Ember burns Thorn, Thorn roots Gilt, Gilt dams Tide, Tide douses Ember.
// A creature whose current beats its target's deals +1 damage, so the
// ring is worth memorising: it turns trades and wins races.

export const CURRENTS = {
  ember: { id: 'ember', name: 'Ember', shape: '▲', beats: 'thorn',
           deep: '#7a1d08', mid: '#c33d12', bright: '#ff8a3d', ink: '#fff3e4' },
  tide:  { id: 'tide',  name: 'Tide',  shape: '●', beats: 'ember',
           deep: '#07304d', mid: '#0e6ea8', bright: '#3fc6e8', ink: '#e8f8ff' },
  thorn: { id: 'thorn', name: 'Thorn', shape: '◆', beats: 'gilt',
           deep: '#173d14', mid: '#2e7d2a', bright: '#8fe05a', ink: '#f2ffe8' },
  gilt:  { id: 'gilt',  name: 'Gilt',  shape: '★', beats: 'tide',
           deep: '#5c3d05', mid: '#b8860b', bright: '#ffd94d', ink: '#fffbe8' },
};

export const CURRENT_ORDER = ['ember', 'thorn', 'gilt', 'tide'];

// counterCurrent(current) -> the current that beats the given one.
export function counterCurrent(current) {
  return CURRENT_ORDER.find((c) => CURRENTS[c].beats === current);
}

// beats(a, b) -> true when current a has the edge over current b.
export function beats(a, b) {
  return CURRENTS[a] && CURRENTS[a].beats === b;
}

// The catalogue. kind: 'creature' fights in a lane, 'spell' resolves at once.
// keywords: guard (must be attacked first), swift (attacks the turn it
// arrives), leech (heals its hero for damage dealt), blast (1 damage to
// creatures in neighbouring lanes when it attacks).
export const CATALOGUE = [
  // ---- Ember: fast, fragile, explosive ----
  { id: 'cinder-fox', name: 'Cinder Fox', current: 'ember', kind: 'creature',
    cost: 2, atk: 3, hp: 2, keywords: ['swift'], art: 'fox',
    text: 'Swift. First spark, first bite.' },
  { id: 'spark-imp', name: 'Spark Imp', current: 'ember', kind: 'creature',
    cost: 1, atk: 2, hp: 1, keywords: [], art: 'imp',
    text: 'Cheap, loud, gone by morning.' },
  { id: 'magma-tortoise', name: 'Magma Tortoise', current: 'ember', kind: 'creature',
    cost: 4, atk: 2, hp: 7, keywords: ['guard'], art: 'tortoise',
    text: 'Guard. Its shell is a slow volcano.' },
  { id: 'ashwing-roc', name: 'Ashwing Roc', current: 'ember', kind: 'creature',
    cost: 5, atk: 5, hp: 4, keywords: ['blast'], art: 'roc',
    text: 'Blast. Cinders fall on the next lane.' },
  { id: 'ember-bolt', name: 'Ember Bolt', current: 'ember', kind: 'spell',
    cost: 2, effect: 'damage', amount: 3, art: 'bolt',
    text: 'Deal 3 damage to any creature or hero.' },
  { id: 'pyre-surge', name: 'Pyre Surge', current: 'ember', kind: 'spell',
    cost: 4, effect: 'sweep', amount: 2, art: 'surge',
    text: 'Deal 2 damage to every rival creature.' },

  // ---- Tide: healing, drawing, wearing the rival down ----
  { id: 'mist-eel', name: 'Mist Eel', current: 'tide', kind: 'creature',
    cost: 2, atk: 2, hp: 3, keywords: ['leech'], art: 'eel',
    text: 'Leech. It drinks the river back.' },
  { id: 'reef-guardian', name: 'Reef Guardian', current: 'tide', kind: 'creature',
    cost: 4, atk: 3, hp: 6, keywords: ['guard'], art: 'crab',
    text: 'Guard. The reef remembers every storm.' },
  { id: 'tidal-serpent', name: 'Tidal Serpent', current: 'tide', kind: 'creature',
    cost: 6, atk: 7, hp: 6, keywords: ['leech'], art: 'serpent',
    text: 'Leech. The whole tide, arriving at once.' },
  { id: 'pearl-diver', name: 'Pearl Diver', current: 'tide', kind: 'creature',
    cost: 3, atk: 3, hp: 3, keywords: [], art: 'diver',
    text: 'When played, draw a card.', onPlay: 'draw' },
  { id: 'healing-rain', name: 'Healing Rain', current: 'tide', kind: 'spell',
    cost: 2, effect: 'heal', amount: 5, art: 'rain',
    text: 'Restore 5 life to your hero.' },
  { id: 'undertow', name: 'Undertow', current: 'tide', kind: 'spell',
    cost: 3, effect: 'damage', amount: 4, art: 'wave',
    text: 'Deal 4 damage to any creature or hero.' },

  // ---- Thorn: big bodies that root the lanes ----
  { id: 'bramble-cub', name: 'Bramble Cub', current: 'thorn', kind: 'creature',
    cost: 1, atk: 1, hp: 3, keywords: [], art: 'cub',
    text: 'Small paws, very sharp hedges.' },
  { id: 'thornback-boar', name: 'Thornback Boar', current: 'thorn', kind: 'creature',
    cost: 3, atk: 4, hp: 3, keywords: [], art: 'boar',
    text: 'It charges through fences it planted.' },
  { id: 'oldroot-giant', name: 'Oldroot Giant', current: 'thorn', kind: 'creature',
    cost: 6, atk: 5, hp: 9, keywords: ['guard'], art: 'giant',
    text: 'Guard. Older than the duel, patient as winter.' },
  { id: 'venom-moth', name: 'Venom Moth', current: 'thorn', kind: 'creature',
    cost: 3, atk: 3, hp: 2, keywords: ['swift'], art: 'moth',
    text: 'Swift. Pretty wings, unpretty sting.' },
  { id: 'thorn-snare', name: 'Thorn Snare', current: 'thorn', kind: 'spell',
    cost: 1, effect: 'freeze', amount: 0, art: 'snare',
    text: 'Freeze a rival creature: it skips its next attack.' },
  { id: 'wild-growth', name: 'Wild Growth', current: 'thorn', kind: 'spell',
    cost: 2, effect: 'buff', amount: 2, art: 'sprout',
    text: 'Give a friendly creature +2/+2.' },

  // ---- Gilt: coin, counsel and second chances ----
  { id: 'coin-sprite', name: 'Coin Sprite', current: 'gilt', kind: 'creature',
    cost: 2, atk: 2, hp: 2, keywords: [], art: 'sprite',
    text: 'When played, gain 1 energy this turn.', onPlay: 'energy' },
  { id: 'gilt-knight', name: 'Gilt Knight', current: 'gilt', kind: 'creature',
    cost: 4, atk: 4, hp: 5, keywords: ['guard'], art: 'knight',
    text: 'Guard. Paid in advance, loyal to the end.' },
  { id: 'sun-herald', name: 'Sun Herald', current: 'gilt', kind: 'creature',
    cost: 5, atk: 4, hp: 4, keywords: [], art: 'herald',
    text: 'When played, your other creatures get +1/+1.', onPlay: 'rally' },
  { id: 'vault-owl', name: 'Vault Owl', current: 'gilt', kind: 'creature',
    cost: 3, atk: 2, hp: 4, keywords: [], art: 'owl',
    text: 'When played, draw a card.', onPlay: 'draw' },
  { id: 'gilded-insight', name: 'Gilded Insight', current: 'gilt', kind: 'spell',
    cost: 2, effect: 'draw', amount: 2, art: 'insight',
    text: 'Draw 2 cards.' },
  { id: 'second-wind', name: 'Second Wind', current: 'gilt', kind: 'spell',
    cost: 1, effect: 'ready', amount: 2, art: 'wind',
    text: 'A friendly creature may attack again, +2 attack this turn.' },
];

export const CARD_BY_ID = Object.fromEntries(CATALOGUE.map((c) => [c.id, c]));

// A duelist's deck list: [cardId, copies]. 26 cards, a curve from 1 to 6.
export const PLAYER_DECK = [
  ['spark-imp', 2], ['bramble-cub', 2], ['cinder-fox', 2], ['mist-eel', 2],
  ['coin-sprite', 2], ['thorn-snare', 1], ['second-wind', 1],
  ['thornback-boar', 2], ['pearl-diver', 1], ['vault-owl', 1],
  ['ember-bolt', 2], ['healing-rain', 1], ['wild-growth', 1],
  ['magma-tortoise', 1], ['reef-guardian', 1], ['gilt-knight', 1],
  ['ashwing-roc', 1], ['sun-herald', 1], ['tidal-serpent', 1],
  ['oldroot-giant', 1], ['gilded-insight', 1],
];

// Rival decks lean harder into one current each, so the counter ring and
// the rival's revealed intent both matter.
export const RIVAL_DECKS = [
  [ // Brine Wisp — tide-leaning, gentle
    ['mist-eel', 3], ['bramble-cub', 2], ['pearl-diver', 2], ['coin-sprite', 2],
    ['reef-guardian', 2], ['healing-rain', 2], ['vault-owl', 2],
    ['thornback-boar', 2], ['gilt-knight', 1], ['undertow', 1],
    ['sun-herald', 1], ['tidal-serpent', 1], ['ember-bolt', 1],
    ['wild-growth', 1], ['gilded-insight', 1], ['spark-imp', 2],
  ],
  [ // The Cinder Keeper — ember-leaning, aggressive
    ['spark-imp', 3], ['cinder-fox', 3], ['venom-moth', 2], ['ember-bolt', 2],
    ['thornback-boar', 2], ['coin-sprite', 2], ['magma-tortoise', 2],
    ['ashwing-roc', 2], ['pyre-surge', 1], ['second-wind', 1],
    ['mist-eel', 2], ['gilt-knight', 1], ['undertow', 1], ['oldroot-giant', 1],
    ['thorn-snare', 1],
  ],
  [ // The Gilt Sovereign — gilt/thorn, heavy and patient
    ['bramble-cub', 2], ['coin-sprite', 2], ['vault-owl', 2], ['gilt-knight', 3],
    ['reef-guardian', 2], ['sun-herald', 2], ['oldroot-giant', 2],
    ['tidal-serpent', 1], ['ashwing-roc', 1], ['pyre-surge', 1],
    ['gilded-insight', 2], ['wild-growth', 2], ['healing-rain', 1],
    ['thornback-boar', 2], ['undertow', 1],
  ],
];

export const RIVALS = [
  { name: 'Brine Wisp', title: 'Keeper of the Shallows', life: 20, face: 'wisp',
    taunt: 'The shallows are kind. I am not required to be.' },
  { name: 'The Cinder Keeper', title: 'Warden of the Ashen Gate', life: 30, face: 'keeper',
    taunt: 'Everything you love is flammable. Begin.' },
  { name: 'The Gilt Sovereign', title: 'Last Light of the Vault', life: 36, face: 'sovereign',
    taunt: 'I have bought better duelists than you. Prove me wrong.' },
];

let uidCounter = 0;

// makeCard(cardId) -> a fresh, mutable copy of a catalogue card.
export function makeCard(cardId) {
  const base = CARD_BY_ID[cardId];
  uidCounter += 1;
  return {
    uid: uidCounter, id: base.id, name: base.name, current: base.current,
    kind: base.kind, cost: base.cost, art: base.art, text: base.text,
    atk: base.atk ?? 0, hp: base.hp ?? 0, maxHp: base.hp ?? 0,
    keywords: [...(base.keywords ?? [])],
    effect: base.effect ?? null, amount: base.amount ?? 0,
    onPlay: base.onPlay ?? null,
    lane: -1, exhausted: false, frozen: false, justPlayed: false,
    bonusAtk: 0, chainBonus: 0,
  };
}

// mulberry32(seed) -> a small deterministic random source, so a shared
// ?seed= link replays the same shuffle for everyone.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// buildDeck(list, rng) -> shuffled array of fresh cards from a deck list.
export function buildDeck(list, rng) {
  const cards = [];
  for (const [id, copies] of list) {
    for (let i = 0; i < copies; i += 1) cards.push(makeCard(id));
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
