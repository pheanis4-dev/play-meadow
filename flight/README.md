# Long Final

A 3D flight simulator that runs in a web browser: six planes, four places to fly, and eleven challenges. No ads, purchases or tracking.

**Install on a phone:** open the game's web address, then Share, Add to Home Screen. After the first visit it works without internet.

- **Planes:** Wren 172 trainer, Jester S2 aerobatic biplane, Kestrel Mk V fighter, Meridian 700 airliner, Talon F-9 jet, Heron 18 glider.
- **Places:** Alpine valley, Coral islands, Red canyon, Harbour city. Morning, noon, dusk or night; calm, breeze or rough air.
- **Challenges:** rings, canyon runs, bridges, loops, balloons, landings, engine failure, an air display and a glider climb. Each has bronze, silver and gold.

## Controls

| | Keyboard |
|---|---|
| Pitch and roll | Arrow keys (down arrow is nose up; can be swapped in Settings) |
| Power | W / S |
| Rudder | A / D |
| Flaps down / up | F / V |
| Landing gear | G |
| Brakes, or air brakes on jets | B or Space |
| Camera | C |
| Lean in to the instruments, panel lights | I, L |
| Smoke | X |
| Realistic or easy | H |
| Pause, restart, mute | P, R, M |

A gamepad works, and phones and tablets get an on-screen stick and power lever.

In the cockpit, click or tap the gear lever, flap lever and switches to work them, drag the throttle, mixture, trim wheel and autopilot knobs, or the panel itself to lean in. Drag to look round.

Two flying styles, chosen on the menu or with H:

- **Realistic** (the default): raw controls, engine start, mixture, fuel burn, propeller torque, trim, spins, flap and gear speed limits, blackout in hard pulls, and a self-ticking checklist.
- **Easy**: holds the bank you set, coordinates turns, guards against the stall and looks after the engine.

| Realistic style | Keyboard |
|---|---|
| Trim, rudder trim | [ and ], comma and full stop |
| Start or stop the engine | E |
| Mixture lean, rich | - and = |
| Parking brake, checklist | Q, K |
| Autopilot, follow the landing beam (Wren, Meridian, Talon) | Z, N |
| Fly with the mouse | Y |
| Small movements | hold Shift |

Joysticks, pedals and throttles are set up in Settings, one lever at a time.

## Files

- `js/planes.js`, `terrain.js`, `physics.js`, `systems.js`, `missions.js`, `autopilot.js`: the planes, the land, the flight model, the engine, fuel, autopilot and checklists, the challenges, and the simple pilot used by the tests. No graphics.
- `js/world.js`, `sky.js`, `hangar.js`, `cockpit.js`, `effects.js`, `sound.js`, `controls.js`, `main.js`: scenery, sky, plane models and cockpit, rings and smoke, audio, input and the game loop.
- A plane is one entry in `planes.js` (weight, wing, lift, drag, engine). Medal times are in `missions.js`.
- When any file changes, change `CACHE` in `sw.js` so devices pick up the new version.

## Checks

- `node flight/tools/test.mjs` checks each plane's speeds, stalls and landings, and has the autopilot fly every challenge in every plane it offers. Add a part name (`model`, `land`, `real`, or a challenge id such as `loop`) to run just that part.
- `node flight/tools/ui.cjs` drives the real page in a headless browser. It needs Playwright and `python3 -m http.server 8123` running in the top folder.

## Credits

- Trees: made with [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT).
- Graphics library: [three.js](https://threejs.org) (MIT). Lettering: B612 (OFL), a typeface designed for cockpit screens.
- Planes, land, sky and sounds are generated in code. Plane names are invented.
