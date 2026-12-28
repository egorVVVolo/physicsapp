# Physicsapp

Interactive physics lessons for **Pearson Edexcel International A Level Physics, Unit 1 (WPH11)**. One Expo app for iOS, Android and web.

## Run locally

    npm ci
    npm run web

For Expo Go, use `npm start` and open the project from the QR code. Run checks with `npm run check`.

To open the scene previews, run `node prototypes/wph11/serve.mjs` and visit [the local preview](http://127.0.0.1:4193/). Their model checks run with `node --test prototypes/wph11/scene.test.mjs`.

## Where things live

| Path | Contents |
|---|---|
| `src/app/` | Navigation and screen entry points |
| `src/content/`, `src/lesson/` | Course and lesson content, lesson player and question interactions |
| `src/physics/`, `src/figures/` | Physics models and lesson diagrams |
| `src/session/`, `src/practice/` | Saved progress and review |
| `src/theme/`, `src/ui/` | Theme, shared controls and feedback |
| [Current task](CURRENT.md), [working rules](AGENTS.md), [plan](docs/PLAN.md) | Resume with `sh scripts/resume.sh` |
| [Codex guide](docs/CODEX.md) | Model settings, prompts and verification examples (Russian) |
| [Archive](docs/archive/README.md) | Earlier plans, decisions and prototypes |
