# Keep AI Open

A website that explains two proposals in Congress affecting open source AI, and helps people contact their senators, representative and other officials.

It's plain HTML, CSS and JavaScript with no build step and no tracking. What visitors type stays in their browser.

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish it

1. In the repository's **Settings > Pages**, set **Source** to **GitHub Actions**.
2. Push to `main`.

`.github/workflows/pages.yml` publishes the site and republishes it daily with a fresh list of members of Congress. GitHub pauses scheduled runs after 60 days without repository activity. If that happens, turn the workflow back on in the **Actions** tab.

To refresh the committed copy of the list, run `node scripts/update-legislators.mjs`.

## Keep it accurate

Bill status and wording are in `index.html`, and the letter and phone script are in `app.js`. When a bill changes, update both, along with the "last reviewed" date in the footer.

## Credits

- Officeholder data: [unitedstates/congress-legislators](https://github.com/unitedstates/congress-legislators), public domain
- Typeface: Schibsted Grotesk, SIL Open Font License (`fonts/OFL.txt`)
