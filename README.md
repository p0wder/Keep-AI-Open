# Keep AI Open

A website that explains two proposals in Congress affecting open source AI, and helps people contact their senators, representative and other officials.

It's plain HTML, CSS and JavaScript with no build step and no tracking. What visitors type stays in their browser.

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish it

Vercel deploys every push to `main`. There is no build step.

`.github/workflows/refresh-officials.yml` checks the lists of members of Congress and state legislators every day and commits them to `main` when they change. GitHub pauses scheduled runs after 60 days without repository activity. If that happens, turn the workflow back on in the **Actions** tab.

To refresh the lists by hand, run `npm ci && npm run update-officials`.

## Keep it accurate

Bill status and wording are in `index.html`, and the messages and phone script are in `app.js`. When a bill changes, update both, along with the "last reviewed" date in the footer.

## Credits

- Members of Congress: [unitedstates/congress-legislators](https://github.com/unitedstates/congress-legislators), public domain
- State legislators and contact forms: [openstates/people](https://github.com/openstates/people), public domain (CC0)
- Typeface: Schibsted Grotesk, SIL Open Font License (`fonts/OFL.txt`)
