{
  const STATES = {
    AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
    DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
    KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
    MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
    NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
    OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
    TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia',
    WI: 'Wisconsin', WY: 'Wyoming', AS: 'American Samoa', DC: 'District of Columbia', GU: 'Guam',
    MP: 'Northern Mariana Islands', PR: 'Puerto Rico', VI: 'U.S. Virgin Islands',
  };
  const TERRITORIES = ['AS', 'DC', 'GU', 'MP', 'PR', 'VI'];
  const SWITCHBOARD = '202-224-3121';
  const NEW_CONGRESS = '2027-01-03';

  const ROLES = {
    citizen: '',
    local: 'I run AI models on my own computer, which keeps my information private and under my control.',
    startup: 'I run a small business, and open models let companies like mine compete without depending on a few large AI providers.',
    dev: 'I am a software developer, and open models are tools I can inspect, adapt and build on.',
    research: 'I work in education and research, where open models let us study how AI behaves instead of taking a company’s word for it.',
  };

  const $ = (id) => document.getElementById(id);
  const ui = Object.fromEntries(
    ['state', 'district', 'name', 'city', 'role', 'why', 'message', 'officials', 'go', 'copy', 'result', 'edited']
      .map((id) => [id, $(id)]),
  );

  let members = [];
  let mode = 'letter';
  let selected = null; // A member, or { other: true } for a state or local official
  const edits = { letter: null, call: null }; // Text the visitor has changed by hand

  /* Officials */

  const inState = (chamber) => members.filter((m) => m.state === ui.state.value && m.chamber === chamber);
  const title = (m) => {
    if (m.chamber === 'senate') return 'Senator';
    if (m.state === 'PR') return 'Resident Commissioner';
    return TERRITORIES.includes(m.state) ? 'Delegate' : 'Representative';
  };

  function showState() {
    const house = inState('house');
    const needsDistrict = house.some((m) => m.district > 0);
    ui.district.replaceChildren(
      new Option('Choose your district', ''),
      ...house.map((m) => new Option(`District ${m.district}: ${m.name}`, m.district)),
    );
    if (!needsDistrict && house[0]) ui.district.value = house[0].district;
    $('district-field').hidden = $('district-hint').hidden = !needsDistrict;
    selected = null;
    showOfficials();
  }

  function officials() {
    const rep = inState('house').filter((m) => ui.district.value !== '' && m.district === Number(ui.district.value));
    return [...inState('senate'), ...rep];
  }

  function link(href, text) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    if (href.startsWith('http')) Object.assign(a, { target: '_blank', rel: 'noopener' });
    return a;
  }

  function card(person, name, detail, links) {
    const box = document.createElement('div');
    box.className = 'person';
    const label = document.createElement('label');
    const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'official' });
    radio.checked = selected === person;
    radio.addEventListener('change', () => { selected = person; writeMessage(); });
    const text = document.createElement('span');
    const small = document.createElement('small');
    small.textContent = detail;
    text.append(name, small);
    label.append(radio, text);
    box.append(label);
    if (links.length) {
      const p = document.createElement('p');
      p.append(...links);
      box.append(p);
    }
    return box;
  }

  const other = { other: true };

  function showOfficials() {
    if (!ui.state.value) {
      selected = null;
      const p = Object.assign(document.createElement('p'), {
        className: 'empty',
        textContent: 'Choose your state to see your two senators and your representative.',
      });
      ui.officials.replaceChildren(p);
      return writeMessage();
    }
    const list = officials();
    if (!list.includes(selected) && selected !== other) selected = list[0] || other;
    ui.officials.replaceChildren(
      ...list.map((m) => {
        const where = m.district ? `${STATES[m.state]} district ${m.district}` : STATES[m.state];
        const phone = m.phone || SWITCHBOARD;
        return card(m, `${title(m)} ${m.name}`, `${m.party}, ${where}`, [
          link(`tel:+1-${phone}`, m.phone ? `Call ${phone}` : `Call the switchboard, ${phone}`),
          link(contactPage(m), m.form ? 'Contact form' : 'Website'),
        ]);
      }),
      card(other, 'State or local official', 'Changes the letter for a governor, legislator or mayor', []),
    );
    writeMessage();
  }

  function contactPage(m) {
    return m.form || m.url || (m.chamber === 'senate'
      ? 'https://www.senate.gov/senators/senators-contact.htm'
      : 'https://www.house.gov/representatives');
  }

  /* Message */

  function greeting() {
    if (!selected) return 'Dear [official’s name],';
    return selected === other ? 'Dear [title and name],' : `Dear ${title(selected)} ${selected.last},`;
  }

  function letter() {
    const isOther = selected === other;
    const state = STATES[ui.state.value];
    const name = ui.name.value.trim() || '[Your name]';
    const city = ui.city.value.trim() || '[Your city and ZIP code]';
    const personal = [ROLES[ui.role.value], ui.why.value.trim()].filter(Boolean).join(' ');

    const paragraphs = isOther
      ? [
          greeting(),
          `I am a resident of ${state}, and I am asking you to protect open source AI. Please oppose any state or local rule that would penalize people for publishing, downloading or running open AI models.`,
          personal,
          'Open models let small companies compete with the largest AI providers. They let people keep their own data on their own computers, and they let independent researchers check how AI works.',
          'Congress is considering proposals that would make open models harder to share, including the TRACE Act (H.R. 11301, 119th Congress) and the SAFE AI Act discussion draft. Please tell our congressional delegation that you oppose them, and keep similar rules out of our own laws. Fraud, hacking and other harmful acts should be punished directly.',
          'Please let me know where you stand.',
        ]
      : [
          greeting(),
          `I am your constituent${state ? ` from ${state}` : ''}, and I am asking you to protect open source AI. Please oppose the TRACE Act (H.R. 11301, 119th Congress), the SAFE AI Act discussion draft, and any later bill that carries the same provisions.`,
          personal,
          'The TRACE Act would require people to register their identity before downloading certain AI models. It also covers models that Americans build from them. That puts law-abiding users in a database while foreign hackers get the same files elsewhere.',
          'The SAFE AI Act draft would hold developers of the largest models liable for some harms regardless of how careful they were. A published model cannot be recalled, so that risk falls hardest on open releases. Developers would have good reason to stop publishing, and startups and people who run AI on their own computers would lose access to new models.',
          'Open models let small companies compete, keep private data private, and let independent researchers check how AI works. Please support open models for everyone, and go after criminal acts directly instead of restricting the tools.',
          'Please let me know where you stand on these proposals.',
        ];
    return [...paragraphs.filter(Boolean), `Sincerely,\n${name}\n${city}`].join('\n\n');
  }

  function script() {
    const isOther = selected === other;
    const name = ui.name.value.trim() || '[your name]';
    const city = ui.city.value.trim() || '[your city and ZIP code]';
    const office = !selected || isOther ? '[official’s name]' : `${title(selected)} ${selected.last}`;
    const why = ui.why.value.trim() || ROLES[ui.role.value];
    return [
      `Hi, my name is ${name}. I’m a constituent from ${city}.`,
      isOther
        ? `I’m calling to ask ${office} to protect open source AI, and to oppose any rule that penalizes people for publishing, downloading or running open AI models.`
        : `I’m calling to ask ${office} to oppose the TRACE Act, H.R. 11301, and the SAFE AI Act discussion draft, because they would make open source AI models harder to publish and use.`,
      why,
      'Open models let small companies compete and let people keep their data on their own computers. Please go after criminal acts directly instead of restricting the tools.',
      `Does ${office} have a position on this yet?`,
      'Thank you for your time.',
      '(If you reach voicemail, leave the same message with your ZIP code and phone number.)',
    ].filter(Boolean).join('\n\n');
  }

  function writeMessage() {
    // Keep hand edits when the recipient changes, but address the letter to the right person.
    if (edits.letter !== null) edits.letter = edits.letter.replace(/^Dear .*,/, greeting);
    ui.message.value = edits[mode] ?? (mode === 'letter' ? letter() : script());
    ui.edited.hidden = edits[mode] === null;
    ui.result.textContent = '';

    const real = selected && selected !== other;
    ui.go.hidden = !real;
    if (!real) return;
    const who = `${title(selected)} ${selected.last}`;
    if (mode === 'letter') {
      ui.go.href = contactPage(selected);
      ui.go.textContent = `Copy and open ${who}’s ${selected.form ? 'contact form' : 'website'}`;
      ui.go.target = '_blank';
    } else {
      const phone = selected.phone || SWITCHBOARD;
      ui.go.href = `tel:+1-${phone}`;
      ui.go.textContent = `Call ${who} at ${phone}`;
      ui.go.removeAttribute('target');
    }
  }

  async function copyMessage() {
    const text = ui.message.value;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ui.message.select();
      if (!document.execCommand('copy')) {
        ui.result.textContent = 'Your browser blocked copying. Select the text above and copy it.';
        return;
      }
    }
    const blanks = /\[[^\]]+\]/.test(text) ? ' Fill in the parts in [brackets] before you send it.' : '';
    ui.result.textContent = `Copied.${blanks}`;
  }

  function setMode(next) {
    mode = next;
    $('tab-letter').setAttribute('aria-pressed', mode === 'letter');
    $('tab-call').setAttribute('aria-pressed', mode === 'call');
    writeMessage();
  }

  /* Setup */

  function chooseState(code) {
    ui.state.value = $('hero-state').value = code;
    try { localStorage.setItem('state', code); } catch { /* Storage is optional. */ }
    showState();
  }

  function showDates(updated) {
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const long = new Date(`${updated}T12:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' });
    $('data-date').textContent = `Officeholder list updated ${long}.`;
    const note = $('term-note');
    if (today < NEW_CONGRESS) {
      note.textContent = 'A new Congress takes office on January 3, 2027. Until then, this list shows current members. Some are leaving, and some House districts will change, so check back in January.';
    } else if (updated <= NEW_CONGRESS) {
      note.textContent = 'This list may still show members from before January 3, 2027. Check your officials on house.gov or senate.gov.';
    }
    note.hidden = !note.textContent;
  }

  for (const id of ['hero-state', 'state']) {
    $(id).append(...Object.entries(STATES).map(([code, name]) => new Option(name, code)));
  }
  $('start').addEventListener('submit', (event) => {
    event.preventDefault();
    chooseState($('hero-state').value);
    $('act').scrollIntoView();
    ui.state.focus({ preventScroll: true });
  });
  ui.state.addEventListener('change', () => chooseState(ui.state.value));
  ui.district.addEventListener('change', () => {
    selected = officials().find((m) => m.chamber === 'house') || null;
    showOfficials();
  });
  for (const field of [ui.name, ui.city, ui.role, ui.why]) field.addEventListener('input', writeMessage);
  ui.message.addEventListener('input', () => { edits[mode] = ui.message.value; ui.edited.hidden = false; });
  $('reset').addEventListener('click', () => { edits[mode] = null; writeMessage(); });
  $('tab-letter').addEventListener('click', () => setMode('letter'));
  $('tab-call').addEventListener('click', () => setMode('call'));
  ui.copy.addEventListener('click', copyMessage);
  ui.go.addEventListener('click', () => { if (mode === 'letter') copyMessage(); });

  writeMessage();
  fetch('data/legislators.json')
    .then((response) => {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then((data) => {
      members = data.members;
      showDates(data.updated);
      let saved = '';
      try { saved = localStorage.getItem('state') || ''; } catch { /* Storage is optional. */ }
      const code = ui.state.value || $('hero-state').value || saved;
      if (STATES[code]) chooseState(code);
    })
    .catch(() => {
      ui.officials.textContent = `The list of officials didn’t load. Reload the page, or call the Capitol switchboard at ${SWITCHBOARD}.`;
    });
}
