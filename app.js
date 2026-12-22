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
  const NO_LEGISLATURE_LIST = ['AS', 'GU', 'MP', 'VI']; // Not in the Open States data
  const SWITCHBOARD = '202-224-3121';
  const SUBJECT = 'Please protect open source AI';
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
    ['state', 'districts', 'name', 'city', 'role', 'why', 'message', 'send', 'result', 'preview']
      .map((id) => [id, $(id)]),
  );

  let congress = [];
  let legislators = []; // State legislators for the chosen state
  let tab = 'congress';
  const picked = { house: '', upper: '', lower: '', legislature: '' }; // District chosen in each chamber
  const edits = { state: null, congress: null, call: null }; // Text the visitor changed by hand
  const opened = new Set(); // Members of Congress whose form or phone link was used

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const link = (href, text, props = {}) =>
    el('a', { href, textContent: text, ...(href.startsWith('http') && { target: '_blank', rel: 'noopener' }), ...props });

  /* Officials */

  const senators = () => congress.filter((m) => m.state === ui.state.value && m.chamber === 'senate');
  const house = () => congress.filter((m) => m.state === ui.state.value && m.chamber === 'house');

  function congressRecipients() {
    const districts = house();
    const rep = districts.length === 1 && !districts[0].district
      ? districts
      : districts.filter((m) => String(m.district) === picked.house);
    return [...senators(), ...rep];
  }

  const stateRecipients = () =>
    legislators.filter((m) => picked[m.chamber] && m.district === picked[m.chamber]);

  function title(m) {
    if (m.title) return m.title;
    if (m.chamber === 'senate') return 'Senator';
    if (m.state === 'PR') return 'Resident Commissioner';
    return TERRITORIES.includes(m.state) ? 'Delegate' : 'Representative';
  }
  const formal = (m) => `${title(m)} ${m.last}`;
  const contactPage = (m) => m.form || m.url || (m.chamber === 'senate'
    ? 'https://www.senate.gov/senators/senators-contact.htm'
    : 'https://www.house.gov/representatives');

  function join(names) {
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  }

  /* District menus */

  function districtMenu(chamber, label, members) {
    const names = new Map();
    for (const m of members) {
      const key = String(m.district);
      names.set(key, [...(names.get(key) || []), m.name]);
    }
    const select = el('select', { id: `district-${chamber}` });
    select.append(new Option('Choose your district', ''));
    for (const [district, people] of names) {
      const prefix = /^\d/.test(district) ? `District ${district}` : district;
      const who = people.length > 2 ? `${people.length} members` : join(people);
      select.append(new Option(`${prefix}: ${who}`, district));
    }
    select.value = picked[chamber];
    select.addEventListener('change', () => {
      picked[chamber] = select.value;
      render();
    });
    return el('div', { className: 'field' }, el('label', { htmlFor: select.id, textContent: label }), select);
  }

  function showDistricts() {
    const menus = [];
    const federal = house();
    if (federal.some((m) => m.district)) menus.push(districtMenu('house', 'U.S. House district', federal));
    const chambers = {
      upper: 'State senate district',
      lower: 'State house or assembly district',
      legislature: ui.state.value === 'DC' ? 'Council seat' : 'State legislature district',
    };
    for (const [chamber, label] of Object.entries(chambers)) {
      const members = legislators.filter((m) => m.chamber === chamber);
      if (members.length) menus.push(districtMenu(chamber, label, members));
    }
    ui.districts.replaceChildren(...menus);
    $('district-hint').hidden = !menus.length;
  }

  /* Messages */

  function greeting(people) {
    if (!people.length) return 'Dear Legislator,';
    return people.length > 4 ? 'Dear Legislators,' : `Dear ${join(people.map(formal))},`;
  }

  function signature() {
    return ['Sincerely,', ui.name.value.trim() || 'Your constituent', ui.city.value.trim()].filter(Boolean).join('\n');
  }

  const personal = () => [ROLES[ui.role.value], ui.why.value.trim()].filter(Boolean).join(' ');

  const templates = {
    // Kept short: some email apps cut off long prefilled messages.
    state: () => [
      greeting(stateRecipients().filter((m) => m.email)),
      `I live in ${STATES[ui.state.value] || 'your district'}, and I am asking you to protect open source AI. Please oppose any state rule that would penalize people for publishing, downloading or running open AI models.`,
      personal(),
      'Open models let small companies compete with the largest AI providers, and let people keep their data on their own computers.',
      'Please also tell our members of Congress that you oppose the TRACE Act (H.R. 11301, 119th Congress) and the SAFE AI Act draft, which would make open models harder to share. Punish fraud and hacking directly instead.',
      'Where do you stand on this?',
      signature(),
    ],
    congress: () => [
      greeting(congressRecipients().slice(0, 1)),
      `I am your constituent${ui.state.value ? ` from ${STATES[ui.state.value]}` : ''}, and I am asking you to protect open source AI. Please oppose the TRACE Act (H.R. 11301, 119th Congress), the SAFE AI Act discussion draft, and any later bill that carries the same provisions.`,
      personal(),
      'The TRACE Act would require people to register their identity before downloading certain AI models. It also covers models that Americans build from them. That puts law-abiding users in a database while foreign hackers get the same files elsewhere.',
      'The SAFE AI Act draft would hold developers of the largest models liable for some harms regardless of how careful they were. A published model cannot be recalled, so that risk falls hardest on open releases. Developers would have good reason to stop publishing, and startups and people who run AI on their own computers would lose access to new models.',
      'Open models let small companies compete, keep private data private, and let independent researchers check how AI works. Please support open models for everyone, and go after criminal acts directly instead of restricting the tools.',
      'Please let me know where you stand on these proposals.',
      signature(),
    ],
    call: () => [
      `Hi, my name is ${ui.name.value.trim() || '[your name]'}. I’m a constituent from ${ui.city.value.trim() || '[your city and ZIP code]'}.`,
      'I’m calling to ask you to oppose the TRACE Act, H.R. 11301, and the SAFE AI Act discussion draft, because they would make open source AI models harder to publish and use.',
      ui.why.value.trim() || ROLES[ui.role.value],
      'Open models let small companies compete and let people keep their data on their own computers. Please go after criminal acts directly instead of restricting the tools.',
      'Do you have a position on this yet?',
      'Thank you for your time.',
      '(If you reach voicemail, leave the same message with your ZIP code and phone number.)',
    ],
  };

  const messageText = (kind) => edits[kind] ?? templates[kind]().filter(Boolean).join('\n\n');
  // Hand-edited text keeps its wording but gets the right name in the greeting.
  const addressed = (kind, people) => messageText(kind).replace(/^Dear .*,/, () => greeting(people));

  /* Sending */

  function emailLinks(people) {
    const to = people.map((m) => m.email).join(',');
    const body = addressed('state', people);
    const query = (fields) =>
      Object.entries(fields).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&');
    return {
      app: `mailto:${to}?${query({ subject: SUBJECT, body: body.replace(/\n/g, '\r\n') })}`,
      Gmail: `https://mail.google.com/mail/?${query({ view: 'cm', fs: 1, to, su: SUBJECT, body })}`,
      Outlook: `https://outlook.live.com/mail/0/deeplink/compose?${query({ to, subject: SUBJECT, body })}`,
      Yahoo: `https://compose.mail.yahoo.com/?${query({ to, subject: SUBJECT, body })}`,
    };
  }

  function stateSection() {
    const code = ui.state.value;
    if (NO_LEGISLATURE_LIST.includes(code)) return null;
    const people = stateRecipients();
    const withEmail = people.filter((m) => m.email);
    const heading = el('h4', { textContent: code === 'DC' ? 'Email your D.C. Council members' : 'Email your state legislators' });
    if (!people.length) {
      return el('section', {}, heading, el('p', {
        className: 'empty',
        textContent: legislators.length ? 'Choose your state districts to write to them.' : 'Loading the list…',
      }));
    }
    const section = el('section', {}, heading);
    if (withEmail.length) {
      const links = emailLinks(withEmail);
      const names = withEmail.length > 4 ? `all ${withEmail.length} legislators` : join(withEmail.map(formal));
      section.append(
        link(links.app, `Email ${names}`, { className: 'btn hot wide' }),
        el('p', { className: 'hint' }, 'Opens your email app with the message filled in. Or use ',
          link(links.Gmail, 'Gmail'), ', ', link(links.Outlook, 'Outlook.com'), ' or ', link(links.Yahoo, 'Yahoo Mail'), '.'),
      );
    }
    for (const m of people.filter((person) => !person.email)) {
      section.append(el('p', { className: 'hint' }, `${formal(m)} has no public email address. `,
        ...(m.url ? [link(m.url, 'Open their web page')] : [])));
    }
    return section;
  }

  function congressRow(m) {
    const phone = m.phone || SWITCHBOARD;
    const where = m.district ? `, district ${m.district}` : '';
    const done = opened.has(m);
    const mark = () => { opened.add(m); render(); };
    const button = link(contactPage(m), done ? 'Copy and open again' : `Copy letter and open ${m.form ? 'form' : 'website'}`, {
      className: done ? 'btn line' : 'btn blue',
    });
    button.addEventListener('click', () => {
      copy(addressed('congress', [m]), `Letter to ${formal(m)} copied. Paste it into the form.`);
      setTimeout(mark); // After the browser has followed the link
    });
    return el('li', {},
      el('div', {},
        el('b', { textContent: `${title(m)} ${m.name}` }),
        el('small', { textContent: `${m.party}${where}${done ? '. Opened' : ''}` }),
        link(`tel:+1-${phone}`, m.phone ? `Call ${phone}` : `Call the switchboard, ${phone}`)),
      button);
  }

  function congressSection() {
    const people = congressRecipients();
    const section = el('section', {},
      el('h4', { textContent: 'Message your members of Congress' }),
      el('p', { className: 'hint', textContent: 'Congress takes messages through web forms. We copy your letter and open the form, and you paste it in.' }),
      el('ul', { className: 'members' }, ...people.map(congressRow)));
    if (house().some((m) => m.district) && !picked.house) {
      section.append(el('p', { className: 'hint', textContent: 'Choose your U.S. House district to add your representative.' }));
    }
    return section;
  }

  async function copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      ui.result.textContent = done;
    } catch {
      ui.result.textContent = 'Your browser blocked copying. Open “Read or edit the message” and copy the text there.';
    }
  }

  /* Page */

  function render() {
    const chosen = Boolean(ui.state.value);
    $('empty').hidden = chosen;
    ui.send.hidden = !chosen;
    if (chosen) ui.send.replaceChildren(...[stateSection(), congressSection()].filter(Boolean));
    if (document.activeElement !== ui.message) ui.message.value = messageText(tab);
    $('edited').hidden = edits[tab] === null;
    $('greeting-note').hidden = tab === 'call';
    for (const button of document.querySelectorAll('[data-tab]')) {
      button.setAttribute('aria-pressed', button.dataset.tab === tab);
    }
  }

  async function loadJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  async function chooseState(code) {
    ui.state.value = $('hero-state').value = code;
    try { localStorage.setItem('state', code); } catch { /* Storage is optional. */ }
    for (const chamber of Object.keys(picked)) picked[chamber] = '';
    legislators = [];
    ui.result.textContent = '';
    showDistricts();
    render();
    if (!code || NO_LEGISLATURE_LIST.includes(code)) return;
    try {
      const data = await loadJson(`data/states/${code}.json`);
      if (ui.state.value !== code) return; // The visitor picked another state meanwhile
      legislators = data.members;
      showDistricts();
      render();
    } catch {
      ui.result.textContent = 'The list of state legislators didn’t load. Reload the page to try again.';
    }
  }

  function showDates(updated) {
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const long = new Date(`${updated}T12:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' });
    $('data-date').textContent = `List of Congress members updated ${long}.`;
    const note = $('term-note');
    if (today < NEW_CONGRESS) {
      note.textContent = 'A new Congress takes office on January 3, 2027, and many state legislatures change in January too. Until then, these are the current members, and some are leaving.';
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
    if ($('hero-state').value !== ui.state.value) chooseState($('hero-state').value);
    $('act').scrollIntoView();
    ui.state.focus({ preventScroll: true });
  });
  ui.state.addEventListener('change', () => chooseState(ui.state.value));
  for (const field of [ui.name, ui.city, ui.role, ui.why]) field.addEventListener('input', render);
  ui.message.addEventListener('input', () => { edits[tab] = ui.message.value; render(); });
  $('reset').addEventListener('click', () => { edits[tab] = null; render(); });
  $('copy').addEventListener('click', () => copy(ui.message.value, 'Copied.'));
  for (const button of document.querySelectorAll('[data-tab]')) {
    button.addEventListener('click', () => { tab = button.dataset.tab; render(); });
  }

  render();
  loadJson('data/congress.json')
    .then((data) => {
      congress = data.members;
      showDates(data.updated);
      let saved = '';
      try { saved = localStorage.getItem('state') || ''; } catch { /* Storage is optional. */ }
      const code = ui.state.value || $('hero-state').value || saved;
      if (STATES[code]) chooseState(code);
    })
    .catch(() => {
      $('empty').textContent = `The list of officials didn’t load. Reload the page, or call the Capitol switchboard at ${SWITCHBOARD}.`;
    });
}
