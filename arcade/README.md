# Snackade

A game portal for a phone, drawn as a dark red vending machine. Twenty-five original touch games, ten of them in 3D (Sky School, Powder Line, Top Corner, Deep Lantern, Booster Back, Ten Down, Snow Shift, Clover Acre, Pocket Putt and Skyline Stack), plus links to Sunrise GT, Ziplark and Play meadow next door. No ads, purchases or tracking.

**Install:** open `arcade/` on the app's web address. On an iPhone use Safari, tap Share, then Add to Home Screen. On Android use Chrome, then Add to Home screen. After the first visit it works without internet.

| Kind | Games |
| --- | --- |
| Skill | Sky School (take off and land a plane), Snow Shift (snow plow), Clover Acre (farm), Pocket Putt, Skyline Stack, Top Corner (free kicks), Booster Back (rocket landing), Ten Down (bowling), Toast Drum, Wobble Goat, Bun Bounce |
| Action | Moth Light, Post Haste, Comet Keeper, Gutter Gecko, Crab Shove (one or two players), Soup Rain, Powder Line (snowboard), Deep Lantern (submarine) |
| Puzzle | Dandelion, Paint Creep, Penguin Post, Sum Snack, Echo Frogs, Odd Sock |

## Files

- `js/engine.js`: canvas, clock, touch, sound and saved scores, shared by every game.
- `js/app.js`: the shelves, search, categories and saved games.
- `js/games/`: one file per game. To add one, write a file that calls `Snack.add({...})`, then list it in `index.html` and in `sw.js`.
- `js/stage3d.js` and `js/3d/`: the shared 3D stage, and one view for each 3D game. The rules stay in `js/games/`. If a phone cannot do 3D, the first five fall back to flat drawings and the five newest say so.
- `shots/`: the pictures on the packets, taken from the games with `tools/shots.cjs`.
- `tools/test.cjs`: plays the games in a headless browser to check they can be won. The commands are at the top of the file.
- When any file changes, change `CACHE` in `sw.js` so phones pick up the new version.

Scores and the farm are saved in the browser on that phone only. Clearing the browser's site data clears them.

Skyline Stack was called Pudding Pile; its id is still `pudding-pile` so best scores carry over.

3D library: three.js (MIT, `vendor/LICENSE`). Trees: made with EZ-Tree by Daniel Greenheck (MIT). Skies: Poly Haven (CC0). Lettering: Russo One and Rubik (OFL, see `fonts/LICENSE`).
