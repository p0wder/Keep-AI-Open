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

`.github/workflows/refresh-officials.yml` checks the list of members of Congress every day and commits it to `main` when it changes. GitHub pauses scheduled runs after 60 days without repository activity. If that happens, turn the workflow back on in the **Actions** tab.

To refresh the list by hand, run `node scripts/update-legislators.mjs`.

## Keep it accurate

Bill status and wording are in `index.html`, and the letter and phone script are in `app.js`. When a bill changes, update both, along with the "last reviewed" date in the footer.

## Credits

- Officeholder data: [unitedstates/congress-legislators](https://github.com/unitedstates/congress-legislators), public domain
- Typeface: Schibsted Grotesk, SIL Open Font License (`fonts/OFL.txt`)
