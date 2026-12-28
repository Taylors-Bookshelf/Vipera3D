// The switches that decide who sees which dailies.
export const BUILD = '2026-12-28a', VERSION = 'test';        // both are filled in when the game goes online: VERSION is 4, 5, 6… counting every update
export const PLAYTEST = true;            // true: everyone can leave notes on each daily, and copy or send them to you
export const LAUNCH = '2026-12-18';      // the date of day 1. Each player's own midnight starts the next day, for ever.
export const TESTER = 'hatchling', AHEAD = 10;       // opening the game with #tester=hatchling opens that many days early, for that person
export const REWARD = 150;               // coins for finishing a daily the first time, along with one scale
export const UNLOCK = { run: 1, coil: 8, burrow: 20, maze: 30 };                   // the level you have to reach
// Streaks are counted for each game on its own. Chests come on day 3 and 10, a royal one on day 20, and then every ten days, every second one royal.
export const chestAt = n => n === 3 ? { name: 'Small chest', coins: 400, scales: 1 } : n && n % 20 === 0 ? { name: 'Royal chest', coins: 4000, scales: 10, royal: true } : n && n % 10 === 0 ? { name: 'Big chest', coins: 1000, scales: 3 } : null;
