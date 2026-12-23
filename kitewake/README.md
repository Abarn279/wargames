# Kitewake

An original cel-shaded sea adventure, in the spirit of the great toon-shaded sailing games. You are Tansy, a lamplighter's apprentice, crossing a silenced sea in a skiff towed by a kite. Relight three lighthouses, then go north and answer the Hush.

Open `index.html` in a browser. There is no build step and no asset files: models, shaders, sound and music are all generated in code.

| Action | Keys | Gamepad |
|---|---|---|
| Move / steer | WASD | Left stick |
| Look | Mouse | Right stick |
| Strike (hold for a spin) | Click or J | X |
| Jump (hold in the air to glide) | Space | A |
| Roll (late rolls slow time) | Shift | B |
| Lock on | Q or right click | LT |
| Flare / weather bell | F / R | RB / LB |
| Use / chart / menu | E / M / Esc | Y / Back / Start |

Touch controls appear on the first touch. Progress is saved in the browser's local storage.

## Code

- `js/core.js`: maths, toon and ink materials, geometry kit
- `js/audio.js`: synthesised effects and the layered score
- `js/input.js`: keyboard, mouse, gamepad, touch
- `js/world.js`: islands, sea, sky, colliders, reusable props
- `js/actors.js`: Tansy, Thimble, enemies, boss
- `js/levels.js`: every island's contents, puzzles and dialogue
- `js/game.js`: loop, camera, HUD, quest state, saving

`vendor/three.min.js` is three.js r159 (MIT, see `vendor/three.LICENSE`).
