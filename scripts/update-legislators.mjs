// Rebuilds data/legislators.json from the public-domain congress-legislators dataset.
// Usage: node scripts/update-legislators.mjs
import { readFile, writeFile } from 'node:fs/promises';

const SOURCE =
  'https://raw.githubusercontent.com/unitedstates/congress-legislators/gh-pages/legislators-current.json';

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
const people = await response.json();

// Name to use after "Senator" or "Representative", matching the name the member goes by.
function surname({ official_full: full, last }) {
  return !full || full.includes(last) ? last : full.split(' ').at(-1);
}

const today = new Date().toISOString().slice(0, 10);
const members = people
  .map((person) => ({ person, term: person.terms.at(-1) }))
  .filter(({ term }) => term.end >= today)
  .map(({ person, term }) => ({
    id: person.id.bioguide,
    name: person.name.official_full || `${person.name.first} ${person.name.last}`,
    last: surname(person.name),
    chamber: term.type === 'sen' ? 'senate' : 'house',
    state: term.state,
    ...(term.type === 'rep' && { district: term.district }),
    party: term.party,
    phone: term.phone || '',
    url: term.url || '',
    form: term.contact_form || '',
  }))
  .sort(
    (a, b) =>
      a.state.localeCompare(b.state) ||
      b.chamber.localeCompare(a.chamber) ||
      (a.district ?? 0) - (b.district ?? 0) ||
      a.last.localeCompare(b.last),
  );

// Refuse to publish a truncated or empty list.
if (members.length < 480) throw new Error(`Only ${members.length} members found; keeping the old file.`);

const rows = members.map((member) => JSON.stringify(member)).join(',\n');
const file = new URL('../data/legislators.json', import.meta.url);
const current = await readFile(file, 'utf8').catch(() => '');
if (current.includes(`"members":[\n${rows}\n]`)) {
  console.log('No changes.');
  process.exit(0);
}
await writeFile(file, `{"updated":"${today}","members":[\n${rows}\n]}\n`);
console.log(`Wrote ${members.length} members.`);
