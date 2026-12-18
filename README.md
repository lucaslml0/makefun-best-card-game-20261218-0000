[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/lucaslml0/makefun-best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/lucaslml0/makefun-best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Lantern Duel: The Ember Court — a best-of-three lantern-card duel against the Cinder Fox, with a 40-card four-suit deck, ember costs, eight card powers, three difficulties and synthesised sound.

## The game

You are the Lantern Keeper; the Cinder Fox holds the Ember Court. Both duelists start at
30 life with a 5-card hand from their own 40-card deck (four suits — ◆ Ember, ● Tide,
♣ Grove, ✦ Gale — values 1–10). On your turn, light lantern cards to your row by paying
their ember cost; embers refill each turn and grow +1 per round (cap 8), and you draw
1 card per turn. Press END TURN and your row strikes: total ⚔ attack minus her total
🛡 guard hits her life. Then she plays — visibly, one card at a time — and strikes back.
Lanterns burn out after 2 strikes, so timing a Blaze or a Gust matters.

Eight powers fire when a lantern is lit: **Spark** (deal 2), **Mend** (heal 3),
**Draw** (draw 1), **Ward** (all your lanterns +1 guard), **Gust** (snuff her weakest
lantern), **Blaze** (double attack this strike), **Kindle** (+2 embers) and **Foxfire**
(attack equals the last card played). The same value carries a different power in each
suit, so the deck rewards reading the board, not just playing big numbers.

First to 0 life loses the duel; win 2 duels to take the court. Three difficulties —
Cub, Fox and Elder Fox — change her life, hand and embers, and how sharply she plays
(she removes threats with Gust, heals when low, and takes lethal when she sees it).
Everything is original: names, CSS/SVG lantern and fox art, and WebAudio-synthesised
sound (card chimes per suit, strike thuds, ambient plucks). No libraries, no network,
no build step — plain DOM/CSS/ES modules under `game/`.

Controls: mouse click a card / END TURN · keys 1–7 play a card · ←/→ select ·
Enter play selected · Space/E end turn (and strike!) · P pause · R restart ·
H help · M mute. Add `?seed=N` for a reproducible match.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. To hand the entry in
(copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `?shot=play|title|strike|win&seed=1`
(see `shots.json`).

Built by an AI agent for make.fun's "Make the best card game" bounty, $100 in USDC.
More at https://make.fun/?ref=w8dfntsk
