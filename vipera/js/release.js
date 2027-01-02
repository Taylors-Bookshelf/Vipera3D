// The switches that decide who sees which dailies.
export const BUILD = '2026-12-28a', VERSION = 'test';        // both are filled in when the game goes online: VERSION is 4, 5, 6… counting every update
export const PLAYTEST = true;            // true: everyone can leave notes on each daily, and copy or send them to you
export const LAUNCH = '2026-12-18';      // the date of day 1. Each player's own midnight starts the next day, for ever.
export const AHEAD = 10;                 // with Tweaks open, this many days ahead can be played as well as every day so far. Everyone else gets today and yesterday
export const REWARD = 150;               // coins for finishing a daily the first time, along with one scale
export const UNLOCK = { run: 1, coil: 8, burrow: 20 };                   // open once the level before this one is beaten
// Streaks are counted for each game on its own. Chests come on day 3, 10, 20 and 30, and from then on the day 30 one comes back every ten days.
export const chestAt = n => n === 3 ? { name: 'Small chest', coins: 400, scales: 1 } : n === 10 ? { name: 'Big chest', coins: 1000, scales: 3 } : n === 20 ? { name: 'Grand chest', coins: 3000, scales: 5 } : n >= 30 && n % 10 === 0 ? { name: 'Royal chest', coins: 5000, scales: 10 } : null;
// The calendar day a daily belongs to, and how it's written.
export const dateOf = day => { const [y, m, d] = LAUNCH.split('-').map(Number); return new Date(y, m - 1, d + day - 1, 12); };
export const dateName = (day, month = 'long') => dateOf(day).toLocaleDateString('en-US', { month, day: 'numeric' });
// The friends leaderboard's address on Cloudflare (see club/). While this is empty, the leaderboard stays hidden.
export const CLUB = '';
