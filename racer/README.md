# Sunrise GT

A 3D sports car racing game for a phone held sideways. Right thumb is gas, left thumb is brake, and tilting the phone steers. No ads, purchases or tracking.

**Install on an iPhone:** open the game's web address in Safari, tap Share, then Add to Home Screen. Tap Allow when it asks for motion, which is the tilt steering. After the first visit it works without internet.

On a computer: arrow keys or WASD, C changes camera, Escape pauses.

## Files

- `js/track.js`, `car.js`, `race.js`: the circuit, the physics and the rules. No graphics. Check them with `node racer/tools/test.mjs` (add `pine`, `canyon` or `harbour` for the other courses).
- `js/world.js`, `look.js`, `sound.js`, `controls.js`, `main.js`: scenery, cars, audio, input and the game loop.
- Difficulty is the `LEVELS` table at the top of `race.js`. The circuit's shape is `COURSES` at the top of `track.js`.
- When any file changes, change `CACHE` in `sw.js` so phones pick up the new version.

## Credits

- Car: "Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets). Changed: logos and most textures removed, simplified, recoloured (`tools/build-car.mjs`).
- Skies and lighting: "Spruit Sunrise", "Venice Sunset" and "Quarry 01" from Poly Haven (CC0). The night sky is drawn in code.
- Trees and turf: made with [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT).
- Graphics library: [three.js](https://threejs.org) (MIT). Lettering: Saira Condensed (OFL).
- Sponsors and driver names are invented.
