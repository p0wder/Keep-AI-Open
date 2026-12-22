// Rebuilds the lists of officials in data/ from two public-domain sources:
//   congress.json     members of Congress (unitedstates/congress-legislators, openstates/people)
//   states/XX.json    state legislators and their public email addresses (openstates/people)
// Usage: npm ci && npm run update-officials
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

const CONGRESS =
  'https://raw.githubusercontent.com/unitedstates/congress-legislators/gh-pages/legislators-current.json';
const PEOPLE = 'https://codeload.github.com/openstates/people/tar.gz/refs/heads/main';
const DATA = new URL('../data/', import.meta.url);

const today = new Date().toISOString().slice(0, 10);

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed: HTTP ${response.status} for ${url}`);
  return response;
}

// Writes a list only when its members changed, so "updated" is the date of the last change.
async function save(name, members, extra = {}) {
  const rows = members.map((member) => JSON.stringify(member)).join(',\n');
  const body = `${JSON.stringify(extra).slice(1, -1)}${Object.keys(extra).length ? ',' : ''}"members":[\n${rows}\n]}\n`;
  const file = new URL(name, DATA);
  const current = await readFile(file, 'utf8').catch(() => '');
  if (current.endsWith(`",${body}`)) return;
  await writeFile(file, `{"updated":"${today}",${body}`);
  console.log(`Updated ${name}: ${members.length} members`);
}

// Name to use after a title, matching the name the member goes by.
function surname(full, last) {
  if (last && full.includes(last)) return last;
  return full.replace(/,? (Jr\.?|Sr\.?|I{2,3}|IV)$/, '').split(' ').at(-1);
}

const byDistrict = (a, b) =>
  String(a.district ?? '').localeCompare(String(b.district ?? ''), 'en', { numeric: true }) ||
  a.last.localeCompare(b.last);

/* State legislators */

const LOWER_TITLES = {
  CA: 'Assembly Member', NV: 'Assembly Member', NY: 'Assembly Member', NJ: 'Assembly Member',
  MD: 'Delegate', VA: 'Delegate', WV: 'Delegate',
};

function stateTitle(state, type) {
  if (state === 'DC') return 'Council Member';
  return type === 'lower' ? LOWER_TITLES[state] || 'Representative' : 'Senator';
}

function stateMember(state, person) {
  const role = person.roles?.find((r) =>
    ['upper', 'lower', 'legislature'].includes(r.type) && (!r.end_date || String(r.end_date) >= today));
  if (!role) return null;
  const email = /^[^\s@,;?&]+@[^\s@,;?&]+\.[a-z]+$/i.test(person.email || '') ? person.email : '';
  const url = (person.links || []).map((link) => link.url).find((link) => link.startsWith('https://')) || '';
  return {
    name: person.name,
    last: surname(person.name, person.family_name),
    title: stateTitle(state, role.type),
    chamber: role.type,
    district: String(role.district),
    party: person.party?.at(-1)?.name || '',
    email,
    ...(!email && { url }),
  };
}

const temp = await mkdtemp(join(tmpdir(), 'people-'));
const congressForms = new Map(); // Bioguide id to contact form
try {
  await writeFile(join(temp, 'people.tgz'), Buffer.from(await (await download(PEOPLE)).arrayBuffer()));
  execFileSync('tar', ['-xzf', 'people.tgz', '--strip-components=2', '--wildcards', '*/data/*/legislature/*'], { cwd: temp });
  await mkdir(new URL('states/', DATA), { recursive: true });

  const jurisdictions = (await readdir(temp, { withFileTypes: true })).filter((entry) => entry.isDirectory());
  const states = [];
  for (const { name: code } of jurisdictions) {
    const folder = join(temp, code, 'legislature');
    const people = await Promise.all(
      (await readdir(folder)).map(async (file) => parse(await readFile(join(folder, file), 'utf8'))),
    );
    if (code === 'us') {
      for (const person of people) {
        const id = person.other_identifiers?.find((other) => other.scheme === 'bioguide')?.identifier;
        if (id && /^https:\/\/[\w.-]+\.(house|senate)\.gov\//.test(person.email || '')) congressForms.set(id, person.email);
      }
      continue;
    }
    const state = code.toUpperCase();
    states.push([state, people.map((person) => stateMember(state, person)).filter(Boolean).sort(byDistrict)]);
  }

  const total = states.reduce((sum, [, members]) => sum + members.length, 0);
  // Refuse to publish truncated lists.
  if (states.length < 52 || total < 6500) throw new Error(`Only ${total} state legislators found; keeping the old files.`);
  for (const [state, members] of states) await save(`states/${state}.json`, members);
} finally {
  await rm(temp, { recursive: true, force: true });
}

/* Members of Congress */

const congress = (await (await download(CONGRESS)).json())
  .map((person) => ({ person, term: person.terms.at(-1) }))
  .filter(({ term }) => term.end >= today)
  .map(({ person, term }) => {
    const name = person.name.official_full || `${person.name.first} ${person.name.last}`;
    return {
      name,
      last: surname(name, person.name.last),
      chamber: term.type === 'sen' ? 'senate' : 'house',
      state: term.state,
      ...(term.type === 'rep' && { district: term.district }),
      party: term.party,
      phone: term.phone || '',
      url: term.url || '',
      form: term.contact_form || congressForms.get(person.id.bioguide) || '',
    };
  })
  .sort((a, b) => a.state.localeCompare(b.state) || b.chamber.localeCompare(a.chamber) || byDistrict(a, b));

if (congress.length < 480) throw new Error(`Only ${congress.length} members of Congress found; keeping the old file.`);
await save('congress.json', congress);
