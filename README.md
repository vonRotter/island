# The Island

A small island of your own. Plant a garden, fish, cook, look after animals, dive in the bay, build, and get to know the
people who live there. The day and the seasons follow the real clock, and there is something new nearly every day. The Game
Hall has nine classic games, there are puzzle locks and hop trails to find, and a second island farther out. English and
Norwegian (bokmål), with optional read-aloud.

A child opens it from the toy island on the rug in the living room, in [Couch](https://vonrotter.github.io/couch/). It can
also be opened on its own. One player: playing together happens in Couch, and the ferry at the Party Pier goes there.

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
- `src/arcade/` is the Game Hall's nine games and what they have in common.
- Time follows the clock. Tests move it with `window.__islandTimeOffset` (milliseconds; `setTime` in `tests/helper.mjs`).

## The link with Couch

Both sites are on the same origin, so they share the browser's storage.

- Couch opens `?profile=<id>&name=<name>&return=<url>&lang=en|no`, with `&play=<key>` for one Game Hall game (the living
  room's television) or `&from=ferry` home from playing together. The profile list is Couch's; the only things written
  there are read-aloud and the help settings.
- The save is `p.<id>.island`. What a child has done in Couch's games is read from Couch's own save and never changed.
- `p.<id>.coop` is a mailbox: Couch puts letters in for games finished together, and the island takes them out.
- `p.<id>.island.from.<game>` is what the other games tell: `{ v: 1, done: { <event>: <ms> } }`.
- `couch-party.passport.<id>` is the passport. Couch and the island both write it, for whoever is playing.
- The school house and the ferry open Couch: `couch/?play=<game>&opts=<json>&profile=<id>&return=<here>` and
  `couch/?together=<id>`.
