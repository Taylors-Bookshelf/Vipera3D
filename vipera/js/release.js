// The switches that decide who sees which dailies.
export const BUILD = '2026-12-27a';
export const PLAYTEST = true;            // true: everyone who opens this build can play every upcoming day and leave notes
export const LAUNCH = null;              // the date of day 1 as 'YYYY-MM-DD' once it's decided. Each player's own midnight starts the next day.
export const TESTER = 'hatchling';       // opening the game with #tester=hatchling keeps upcoming days open for that person after launch
export const REWARD = 150, SCALES = 20;  // coins for finishing a daily the first time, and how many finishes earn the Dawn Adder
