# Vipera 3D

A 3D snake game on tiny planets: 45 levels across 15 worlds, and three daily games (Run, Coil and Burrow). It runs in the browser on phones and computers.

**Play it:** https://taylors-bookshelf.github.io/Vipera3D/

This is an early playtest. The game has no accounts, ads or analytics. Progress and playtest notes stay on the player's device unless they choose to share them. The friends leaderboard is the one exception: players who join a club share a nickname, their snake and recent daily results with that club, and leaving deletes them.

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
| The friends leaderboard's server | `club/worker.js`, and its address in `vipera/js/release.js` |
| Check the rules, every daily and the leaderboard | `node tests/rules.mjs`, `node tests/dailies.mjs` and `node tests/club.mjs` (Node 24) |

The daily games need no upkeep. A new day opens at each player's midnight. After the two-year stock runs out, the puzzles come back mirrored, and Run tracks are made from the day number.

Every push to `main` runs those checks. If they pass, the site updates.

## Friends leaderboard

The site itself only serves files, so the leaderboard has a small server on Cloudflare's free plan:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Taylors-Bookshelf/Vipera3D/tree/main/club)

Put the address Cloudflare gives you in `CLUB` in `vipera/js/release.js`. While `CLUB` is empty, the leaderboard is hidden. To try it on your own computer, run `node tools/club-local.mjs` next to the game.

## Credits

The game's own code and art are © 2026 Taylor's Bookshelf, all rights reserved. It includes [Three.js](https://threejs.org) (MIT License) and the fonts Lilita One and Nunito (SIL Open Font License). Their licenses are in `vipera/lib` and `vipera/fonts`.
