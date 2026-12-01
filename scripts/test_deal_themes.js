import pokemonList from '../src/data/pokemon.json' with { type: 'json' };
import formsList from '../src/data/forms.json' with { type: 'json' };
import speciesMeta from '../src/data/speciesMeta.json' with { type: 'json' };
import {
  BALLS_PER_SET,
  createSession,
  ROUNDS,
  THEME_CATEGORIES,
} from '../src/game/dealOrNoDeal.js';

let failures = 0;
function check(cond, msg) {
  if (!cond) {
    failures++;
    console.error(`  ❌ ${msg}`);
  } else {
    console.log(`  ✅ ${msg}`);
  }
}

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

console.log('--- Category definitions ---');
const expectedIds = ['gen', 'color', 'legend', 'type', 'stage', 'form', 'power', 'stat', 'size', 'egg'];
check(
  JSON.stringify(THEME_CATEGORIES.map((c) => c.id)) === JSON.stringify(expectedIds),
  `Deal themes = ${expectedIds.join(', ')}`
);
check(THEME_CATEGORIES.every((c) => typeof c.label === 'string' && c.label.length > 0), 'Every theme has a label');

console.log('--- New source data ---');
check(pokemonList.every((p) => Number.isFinite(p.height) && Number.isFinite(p.weight)), 'Base species have height and weight');
check(formsList.every((f) => Number.isFinite(f.height) && Number.isFinite(f.weight)), 'Alternate forms have form-specific height and weight');
check(Object.values(speciesMeta).every((m) => Array.isArray(m.eggGroups)), 'Species metadata has egg groups');

console.log('--- Session shape ---');
const sessions = [];
for (const gens of [undefined, [1], [3], [6], [9]]) {
  const rng = seededRandom(1234 + (gens ? gens[0] : 0));
  const session = createSession({ playerNames: ['A', 'B'], gens, rng });
  sessions.push(session);
  const label = gens ? `gens ${gens.join(',')}` : 'all gens';
  check(session.rounds.length === ROUNDS, `${label}: ${ROUNDS} rounds built`);
  check(
    session.rounds.every((r) => r.entries.length === BALLS_PER_SET),
    `${label}: every round has ${BALLS_PER_SET} entries`
  );
  check(
    session.rounds.every((r) => THEME_CATEGORIES.some((c) => c.id === r.category)),
    `${label}: every round has a known category`
  );
  check(
    session.rounds.every((r) => typeof r.label === 'string' && r.label.length > 0),
    `${label}: every round has a theme label`
  );
  const ids = session.rounds.flatMap((r) => r.entries.map((e) => e.id));
  check(new Set(ids).size === ROUNDS * BALLS_PER_SET, `${label}: all ${ROUNDS * BALLS_PER_SET} entries are unique`);
}

console.log('--- Theme coverage ---');
const rng = seededRandom(99);
const seen = new Map();
for (let i = 0; i < 120; i++) {
  const session = createSession({ playerNames: ['A', 'B'], rng });
  session.rounds.forEach((round) => {
    if (!seen.has(round.category)) seen.set(round.category, new Set());
    seen.get(round.category).add(round.label);
  });
}
expectedIds.forEach((id) => {
  check(seen.has(id), `Theme ${id} appeared in generated sessions`);
  check((seen.get(id) || new Set()).size > 0, `Theme ${id} produced valid labels`);
});
check((seen.get('type') || new Set()).size > 1, 'Type theme produces multiple type labels');
check((seen.get('egg') || new Set()).size > 1, 'Egg Group theme produces multiple egg-group labels');

if (failures) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll Deal theme checks passed.');
