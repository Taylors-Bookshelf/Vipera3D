# Vipera 3D

A 3D snake game on tiny planets: 45 levels across 15 worlds, and four daily games (Run, Coil, Burrow and Maze). It runs in the browser on phones and computers.

**Play it:** https://taylors-bookshelf.github.io/Vipera3D/

This is an early playtest. The game has no accounts, ads or analytics. Progress and playtest notes stay on the player's device unless they choose to share them.

## Work on it

There is no build step. Serve the `vipera` folder and open it:

```bash
python3 -m http.server 8767 --directory vipera
```

| What | Where |
| --- | --- |
| The game | `vipera/` |
| Boss sizes, prices, difficulty | `vipera/js/config.js` |
| Launch date, streak chests, which level opens each daily | `vipera/js/release.js` |
| Two years of puzzles, and the tool that made them | `vipera/js/bank.js`, `tools/make-dailies.mjs` |
| Check the rules and every daily | `node tests/rules.mjs` and `node tests/dailies.mjs` |

The daily games need no upkeep. A new day opens at each player's midnight. After the two-year stock runs out, the puzzles come back mirrored, and Run tracks are made from the day number.

Every push to `main` runs those checks. If they pass, the site updates.

## Credits

The game's own code and art are © 2026 Taylor's Bookshelf, all rights reserved. It includes [Three.js](https://threejs.org) (MIT License) and the fonts Lilita One and Nunito (SIL Open Font License). Their licenses are in `vipera/lib` and `vipera/fonts`.
