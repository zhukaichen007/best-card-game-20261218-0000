[![best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000) [![rank](https://make.fun/badge/best-card-game-20261218-0000/zhukaichen007/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000) [![reward](https://make.fun/badge/best-card-game-20261218-0000/zhukaichen007/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

# Tide & Ember — Duel of the Four Currents

Three lanes. Four currents. Your rival's hand lies **face-up** on the
table and its plan is announced before it acts — so every turn is a
reading test: counter the current it is about to play, chain your own,
and bring three rivals down in a row.

- **The ring:** ▲ Ember burns ◆ Thorn, ◆ Thorn roots ★ Gilt, ★ Gilt
  dams ● Tide, ● Tide douses ▲ Ember. Attacking a creature your current
  beats deals +1 damage — trades flip on it, and the intent strip tells
  you exactly which counter to hold.
- **Chains:** play same-current cards back-to-back in one turn and each
  one grows: the 2nd gains +1/+1 (spells gain +1 effect), the 3rd
  +2/+2, and so on. Switching current breaks the chain, so hand order
  is a decision, not a detail.
- **A readable rival:** its hand is face-up, its intent is telegraphed,
  and it plays for chain bonuses, counter-current lanes, favourable
  trades and lethal — Brine Wisp, the Cinder Keeper, then the Gilt
  Sovereign at 36 life. Calm and Storm difficulties, streak and score
  across the run.
- **26-card decks, real keywords:** ⛨ Guard must be fought first,
  » Swift strikes at once, ♥ Leech heals its hero, ✳ Blast splashes the
  neighbouring lanes — plus draw, freeze, rally, ready-again and sweep
  spells, growing energy (3→8), fatigue when a deck runs dry.
- **Feel:** cards deal in with a flip, slam into lanes, lunge and shake
  in clashes, damage numbers float, chains chime up a pentatonic ladder,
  and a win lands with sparks and a fanfare. All art is original inline
  SVG; all sound is synthesised WebAudio. No assets, no network.

## How to run it

Serve `game/` with any static HTTP server and open `game/index.html`
in desktop Chrome. No build step, no network request. Add `?seed=123`
to replay a shared shuffle.

```sh
node serve.ts
# open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| Click a glowing card, then a lane / target | Play a creature or aim a spell |
| Click your creature, then its target | Attack (Guards first) |
| 1–7 | Pick a hand card |
| Q / W / E | Choose the west / centre / east lane |
| Arrow keys + Enter | Aim among highlighted targets |
| Space | End turn |
| H / M / R | Help / mute / restart the duel |
