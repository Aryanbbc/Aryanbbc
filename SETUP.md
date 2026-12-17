# Animated GitHub profile cards

## Customize once

Edit only `profile/config.json` for your name, role, location, commit-style updates, stack, four projects, and social links. Replace the example Instagram, LinkedIn, and email values before publishing.

Your portrait is included at `profile/assets/profile-photo.png` as a top-aligned square crop with the background removed. The renderer reads its alpha channel and samples the subject into a 40×40 square mosaic; transparent cells reveal the card background in both themes. Replace that PNG whenever you want to use a different photo.

## Build locally

```bash
npm install
GITHUB_TOKEN=YOUR_GITHUB_TOKEN npm run fetch
npm run render
npm run preview
```

A fine-grained or classic GitHub token with public profile/repository read access is sufficient. The fetch script reads only public GraphQL profile data. If `GITHUB_TOKEN` is absent, it exits successfully and the cards that depend on GitHub activity are marked `SAMPLE DATA`.

Open `http://localhost:4173` for the side-by-side light/dark preview. The generated profile assets are in `profile/cards/`; `README.md` is the finished GitHub profile README.

## Publish

Copy the generated `README.md`, `.github/workflows/profile-cards.yml`, `package.json`, `package-lock.json`, `.gitignore`, and `profile/` into the repository named exactly `Aryanbbc`. Commit and push yourself. The workflow refreshes cards daily, on manual dispatch, and on changes under `profile/` (excluding generated cards/data). It uses the repository's built-in `GITHUB_TOKEN` and only commits when generated output changes.

The npm lockfile is seeded with the exact direct dependency pins. Run `npm install` once in a network-enabled environment before committing if you want npm to expand it with the complete transitive dependency tree for reproducible `npm ci` installs.
