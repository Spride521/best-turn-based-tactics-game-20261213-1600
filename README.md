# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Spride521/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Spride521/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Tideglass Wardens** — a turn-based tactics game on a drowned bell causeway. Four lantern-keepers (Harpooner, Lantern Keeper, Tide Mender, Netcaster) hold a 12×9 grid against rust crabs, fog skitters, spitter eels and the Bell Husk across three missions. Individual initiative queue, blue move tiles and amber attack-range tiles, a damage preview that breaks down cover / high ground / flanking / counterattack before you commit, misses that name their cause, terrain that changes the plan (shallows cost 2, coral is cover, lantern platforms are high ground), abilities that combine (root a pack, drag a crab off cover, blind the husk, mend the wounded), and an enemy AI that focus-fires, takes cover and keeps its distance. Mouse and keyboard, static files, no network requests, all art drawn in canvas and all sound synthesized with WebAudio.

## Run it

```sh
# Play in a desktop browser (any static server, or open the file directly):
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080

# Hand in the entry (copies game/ + screenshots/ and writes dossier.json):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: click a blue tile to move, click an enemy inside the amber range to attack, hover an enemy for the damage preview, Q arms the ability, E ends the turn, WASD/arrows move the cursor, Enter confirms, Tab cycles enemies, Esc cancels, R restarts, M mutes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0k11x8a9&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
