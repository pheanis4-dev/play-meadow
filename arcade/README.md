# Snackade

A game portal for a phone, drawn as a vending machine. Twenty original touch games, plus links to Play meadow and Sunrise GT next door. No ads, purchases or tracking.

**Install:** open `arcade/` on the app's web address. On an iPhone use Safari, tap Share, then Add to Home Screen. On Android use Chrome, then Add to Home screen. After the first visit it works without internet.

| Kind | Games |
| --- | --- |
| Skill | Sky School (take off and land a plane), Snow Shift (snow plow), Clover Acre (farm), Pocket Putt, Pudding Pile, Toast Drum, Wobble Goat, Bun Bounce |
| Action | Moth Light, Post Haste, Comet Keeper, Gutter Gecko, Crab Shove (one or two players), Soup Rain |
| Puzzle | Dandelion, Paint Creep, Penguin Post, Sum Snack, Echo Frogs, Odd Sock |

## Files

- `js/engine.js`: canvas, clock, touch, sound and saved scores, shared by every game.
- `js/app.js`: the shelves, search, categories and saved games.
- `js/games/`: one file per game. To add one, write a file that calls `Snack.add({...})`, then list it in `index.html` and in `sw.js`.
- `tools/test.cjs`: plays the games in a headless browser to check they can be won. The commands are at the top of the file.
- When any file changes, change `CACHE` in `sw.js` so phones pick up the new version.

Scores and the farm are saved in the browser on that phone only. Clearing the browser's site data clears them.

Lettering: Titan One and Rubik (OFL, see `fonts/LICENSE`).
