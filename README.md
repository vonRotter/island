# The Island

A quiet island that you bring back to life. You come ashore from the ferry, where four neighbours are left, and get an empty
cottage with a hole in the roof. First you make a home. Then travellers write to the island: they stay at the camp, you get to
know them, and you build them somewhere to live. Things break and stay broken until somebody mends them, the notice board has
a few jobs each day, and the community house is put in order room by room. In between there is a garden, fishing, cooking,
animals, diving, a mine, and nine classic games in the Game Hall. Those games are also the island's puzzles: pipes, lamps,
store rooms, and locks.

The day follows the real clock, and a season lasts a week. A missed day costs nothing. English and Norwegian (bokmål), with
optional read-aloud. One player.

It opens from the toy island on the rug in the living room, in [Couch](https://vonrotter.github.io/couch/), or on its own.

Address: **https://vonrotter.github.io/island/** (GitHub Actions deploys `dist` on every push to `main`; Pages must use
**Settings, Pages, Source: GitHub Actions**).

## Controls

| | Keyboard | Gamepad (Xbox names) |
|---|---|---|
| Walk | WASD or arrows | Left stick |
| Jump | Space / Enter | A |
| Use, talk, go in | E / right Shift | X |
| Bag | Tab | D-pad up |
| Hotbar | 1 to 9 | D-pad left and right |
| Journal | F | D-pad down |
| Map | M | View |
| Emotes | G | Y |
| Menu (in an activity: pause) | Esc | Start |

The first other device that is pressed takes over. The menu has "Help me play", sound, read-aloud, language, and the way
back to the living room.

## Development

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm test         # every test in headless Chromium; npm test -- save strings for some
```

- `src/main.js` starts the game. `src/core/shell.js` is what stands round it: drawing, input, the pause menu, and saving.
  `src/core/couch.js` is the link with Couch and the other games. The rest of `src/core/` are the shared basics. They came
  from Couch and are this game's own copy now.
- `src/island/` is the island. `island.js` is the scene and ties the rest together; `map.js` is where everything stands;
  `save.js` is what is remembered; `today.js`, `village.js`, `events.js`, and `seasons.js` decide what a day brings;
  `dive*.js` is the dive. Texts are in `texts/`, or beside the thing they belong to; what things look like is in `models/`.
- The town: `residents.js` is who lives here and how far the island has come (`save.town`); `town.js` is the arrival, the first
  home, and the welcome dinner; `camp.js` the newcomers; `upkeep.js` what breaks; `board.js` the notice board; `house.js` the
  community house; `mine.js` the mine; `market.js` the market on
  the lawn with your own stall; `loom.js` the weaver, your clothes, and the scarves you give away; `school.js` the
  teacher and the lessons the neighbours hold; `mend.js` the workshop, where you take things apart and put them together; `air.js` the
  balloon, its winds, and what people only say far out at sea; `voyage.js` Grumbleton's
  ship, its cargo, and who goes along; `feast.js` the long table, when
  everything is done; `work.js` which game a piece of work is.
- `src/arcade/` is the Game Hall's nine games and what they have in common.
- Time follows the clock. Tests move it with `window.__islandTimeOffset` (milliseconds; `setTime` in `tests/helper.mjs`).

## The link with Couch

Both sites are on the same origin, so they share the browser's storage.

- Couch opens `?profile=<id>&name=<name>&return=<url>&lang=en|no`, with `&play=<key>` for one Game Hall game (the living
  room's television). The profile list is Couch's; the only things written there are read-aloud and the help settings.
- The save is `p.<id>.island`.
- `couch-party.passport.<id>` is how long each game has been played, for Couch's page for parents.
- "Back to the living room" in the menu goes back. Nothing else on the island leads to another game.
