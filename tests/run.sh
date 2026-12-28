#!/bin/zsh
# tests/run.sh [matches]: full matches and boss fights for a spread of levels, in parallel
d=$(mktemp -d); cd "$(dirname $0)/.."
for a in 1 12 23 34 45; do node tests/balance.mjs ${1:-12} $a > $d/m$a 2>&1 & node tests/boss.mjs ${1:-12} $a > $d/b$a 2>&1 & done; wait
for a in 1 12 23 34 45; do cat $d/m$a; done; for a in 1 12 23 34 45; do cat $d/b$a; done
