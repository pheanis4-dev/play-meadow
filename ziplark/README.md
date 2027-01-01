# Ziplark

A 3D open-world superhero game for a phone or tablet. Ziplark, a courier turned hero, swings through the seaside city of Port Marigold on a grappling line and stops the Rustlings, a gang of runaway cleaning robots led by Baron Rattle. No ads, purchases or tracking. The hero, city, story, art and music are original.

**Install:** open `ziplark/` on the app's web address, then add it to the home screen. It works held sideways or upright. After the first visit it works without internet.

| Button | What it does |
| --- | --- |
| Stick | Run, steer a swing, climb a wall |
| Rope | Hold to swing. Let go at the top to fly |
| Punch | Leaps at the nearest robot. The third hit is the big one |
| Jump, Dash | Get over or away from trouble |
| Zip | Flies to the roof marked with a green circle |
| Gust | A shock wave, once the bar under the health is full |
| Drive | Borrows a sports car when you stand by one |

Drag anywhere else to look around. On a computer: WASD, Shift rope, Space jump, J punch, K dash, Q zip, G gust, E drive, Escape pause.

There are ten calls to answer, then endless small ones. Marigolds found around the city or earned from calls buy skills and suits. Progress is saved in the browser on that device only.

## Files

- `js/city.js`, `hero.js`: the map and the movement. No graphics.
- `js/calls.js`: the calls, as plain lists of steps. `js/foes.js`: the robots; their strength is the `KIND` table at the top.
- `js/build.js`, `body.js`, `cars.js`, `sound.js`: the city, characters, cars and audio, made in code with scanned surfaces from `assets/`.
- `js/lens.js`: camera effects (corner shading, glow, film colour). Switched off on slow devices and by Picture > Faster.
- `js/main.js`: camera, controls, fights, menus and the game loop.
- `tools/test.cjs` plays every call. `tools/icon.cjs` takes the icon.
- When any file changes, change `CACHE` in `sw.js` so devices pick up the new version.

## Credits

- Sports car: "Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplified and recoloured.
- Brick, whitewashed brick, concrete, plaster, pale stone and bark scans: [Poly Haven](https://polyhaven.com) (CC0), by Rob Tuytel, Charlotte Baglioni, Dimitrios Savva and others.
- Leaves and grass: taken from pictures already in this project, made with [EZ-Tree](https://github.com/dgreenheck/ez-tree) (MIT).
- Sky: drawn by `tools/sky.cjs`, not a photograph.
- Graphics library: [three.js](https://threejs.org) (MIT, `vendor/LICENSE`). Lettering: Russo One and Rubik (OFL, `fonts/LICENSE`).
