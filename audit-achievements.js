// Repeatable achievement QA: every id in the ACHIEVEMENTS table must be unique,
// every unlockAch() call must name a real entry, and every entry must have a
// path that unlocks it. The skater and stargazer duplicates slipped past review
// because the unlock guard is id-keyed and silently swallows the second claim.
// Run: node audit-achievements.js
const fs = require('fs');

const story = fs.readFileSync(__dirname + '/js/story.js', 'utf8');
const all = [...story.matchAll(/id: '([A-Za-z0-9_]+)'/g)].map(m => m[1]);
const named = [...story.matchAll(/\{ id: '([A-Za-z0-9_]+)',\s*name:/g)].map(m => m[1]);
const dupAll = all.filter((v, i) => all.indexOf(v) !== i);
const dupNamed = named.filter((v, i) => named.indexOf(v) !== i);

const files = ['js/main.js', 'js/story.js', 'js/fx.js', 'js/world.js', 'js/horse.js', 'js/wolf.js'];
const unlocked = new Set();
for (const f of files) {
  const s = fs.readFileSync(__dirname + '/' + f, 'utf8');
  for (const m of s.matchAll(/unlockAch\('([A-Za-z0-9_]+)'/g)) unlocked.add(m[1]);
  // vistas unlock dynamically: unlockAch(inV.ach) reads the table at main.js VISTAS
  for (const m of s.matchAll(/ach: '([A-Za-z0-9_]+)'/g)) unlocked.add(m[1]);
}
const namedSet = new Set(named);
const orphanUnlocks = [...unlocked].filter(u => !namedSet.has(u));
const neverUnlocked = named.filter(i => !unlocked.has(i));

console.log('named entries:', named.length, '| unlock calls:', unlocked.size);
console.log('duplicate ids (all):', JSON.stringify(dupAll));
console.log('duplicate ids (named):', JSON.stringify(dupNamed));
console.log('unlock ids not in table:', JSON.stringify(orphanUnlocks));
console.log('table ids never unlocked:', JSON.stringify(neverUnlocked));
const clean = !dupAll.length && !orphanUnlocks.length && !neverUnlocked.length;
console.log(clean ? 'AUDIT CLEAN' : 'AUDIT FINDINGS ABOVE');
process.exit(clean ? 0 : 1);