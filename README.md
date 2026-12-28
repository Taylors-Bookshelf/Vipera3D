# Vipera 3D

A 3D snake game on tiny planets, with four dailies: Coil, Burrow, Maze and Run. It runs in the browser on phones and computers.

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
| Who sees which dailies, and the launch date | `vipera/js/release.js` |
| Make more dailies | `tools/make-dailies.mjs` |
| Check the rules and every daily | `node tests/rules.mjs` and `node tests/dailies.mjs` |

Every push to `main` runs those checks. If they pass, the site updates.

## Credits

The game's own code and art are © 2026 Taylor's Bookshelf, all rights reserved. It includes [Three.js](https://threejs.org) (MIT License) and the fonts Lilita One and Nunito (SIL Open Font License). Their licenses are in `vipera/lib` and `vipera/fonts`.
