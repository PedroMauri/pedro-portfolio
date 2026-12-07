# Pedro Mauri

Personal site for [pedromauri.com](https://pedromauri.com). React, TypeScript, and Vite. Production deploys from `main`.

While maintenance mode is on, `/` shows a holding page (**Site temporarily unavailable**). Admin and the private pages it opens stay available. See [docs/maintenance-mode.md](docs/maintenance-mode.md).

## Private areas

`/admin` is the hub. It links to the French course, immigration documents, company shares, and the family game. See [docs/admin-hub.md](docs/admin-hub.md) and [docs/admin-jogo.md](docs/admin-jogo.md).

The French course lives at `/study/french`: week 1 (greetings), week 2 (the week and a daily routine), week 3 (home and family), and week 4 (work in Calgary), each with continuous audio, quizzes, and a written exam. See [docs/french-course.md](docs/french-course.md).

## Scripts

```bash
npm install
npm run dev
npm run build
npm run lint
npm run test:french
npm run test:documents
node scripts/check-maintenance-mode.mjs
node scripts/check-admin-jogo-gate.mjs
```

`npm run dev` keeps maintenance on. For the public portfolio locally:

```bash
VITE_MAINTENANCE_MODE=0 npm run dev
```
