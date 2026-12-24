# Kitewake

An original cel-shaded sea adventure, in the spirit of the great toon-shaded sailing games. You are Tansy, a lamplighter's apprentice, crossing a silenced sea in a skiff towed by a kite. Relight three lighthouses, then go north and answer the Hush.

There are no asset files: models, shaders, sound and music are all generated in code.

```sh
npm install
npm run dev        # play at http://localhost:5173
npm run build      # type-check, then write dist/, which also opens straight from disk
npm test           # unit tests
npm run typecheck
npm run format
```

| Action                          | Keys             | Gamepad          |
| ------------------------------- | ---------------- | ---------------- |
| Move / steer                    | WASD             | Left stick       |
| Look                            | Mouse            | Right stick      |
| Strike (hold for a spin)        | Click or J       | X                |
| Jump (hold in the air to glide) | Space            | A                |
| Roll (late rolls slow time)     | Shift            | B                |
| Lock on                         | Q or right click | LT               |
| Flare / weather bell            | F / R            | RB / LB          |
| Use / chart / menu              | E / M / Esc      | Y / Back / Start |

Touch controls appear on the first touch. Progress is saved in the browser's local storage.

## How the code fits together

`Game` (`src/game/Game.ts`) builds every service and updates them in order each frame. It implements `GameContext`, the interface through which everything else reaches the services it needs. Nothing is global except shader uniforms.

| Folder                                | What lives there                                                              |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| `game`                                | `Game`, `GameContext`, story progress, saving, rendering                      |
| `player`                              | `Player`, its tools, and one class per action in `states`                     |
| `enemies`                             | `Enemy` and its subclasses, camps that spawn them, and the boss, `Hush`       |
| `islands`                             | `Island` and one subclass per place: its scenery, puzzles, people, objectives |
| `props`                               | `Prop` and its subclasses: braziers, gates, chests, mirrors, windmills        |
| `characters`                          | `Villager`, and the model shared by everyone with legs                        |
| `boat`, `combat`, `camera`            | Thimble and her kite, projectiles and pickups, the camera                     |
| `story`                               | Dialogue, cutscenes, rewards, travel, objectives, the boss encounter          |
| `world`, `physics`                    | Terrain, sea, sky, wind, weather, colliders                                   |
| `ui`                                  | HUD, dialogue box, chart, menus                                               |
| `rendering`, `audio`, `input`, `math` | Supporting layers that know nothing of the story                              |

### Adding things

- **An enemy:** extend `Enemy`, then spawn it from an island's `addCamp`.
- **A prop:** extend `Prop` and register it with `game.props.add`. Implement `Smashable` if it can be hit.
- **A player action:** extend `PlayerState` and enter it with `player.changeState`.
- **An island:** add its shape to `world/islandSpecs.ts`, extend `Island`, and list it in `Archipelago`.

### Conventions

x is east, z is south, and sea level is y = 0. Heading 0 faces south. Distances are in metres and times in seconds. Scenery is placed with seeded random numbers, so changing a seed or the order of calls in `furnish` moves the trees.

Browser tests can reach the running game at `window.kitewake`: call `stop()`, then `update(1 / 60)` and `render()` by hand.
