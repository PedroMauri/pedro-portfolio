# Admin hub

URL: https://pedromauri.com/admin  
Password: `pedrodm123`

While maintenance mode is on, the public portfolio shows a holding page. Admin and the private areas linked from here stay available. See [maintenance-mode.md](./maintenance-mode.md).

Optional override in Vercel: `VITE_ADMIN_PASSWORD`

Not linked in public navigation. `noindex` + robots disallow.

## Links from the hub

| Button | Path | Notes |
|--------|------|--------|
| Portfolio | `/` | Public site |
| Private portfolio | `/admin/private-portfolio` | Index of company-specific shares |
| French | `/study/french` | Weeks 1–4 with continuous audio, quizzes, and written exams. See [french-course.md](./french-course.md) |
| Immigration | `/immigration` | Index of program folders + documents |
| Jogo do Henry & Davi | `/admin/jogo/` | Private family game. Files are not in this repo; see [admin-jogo.md](./admin-jogo.md) |

## French

`/study/french` is the in-page course. Weeks 1, 2, 3, and 4 have continuous audio (one MP3 per day). Week 2 is the days of the week and a daily routine. Week 3 is the house and the family. Week 4 is work in Calgary: the job, colleagues, email, a meeting, and offering help, still without clock time. A missed exam topic can be drilled without replacing the saved score. Details: [french-course.md](./french-course.md).

## Immigration

| Folder | Path | Notes |
|--------|------|--------|
| Documents | `/immigration/documents` | Shared docs for AAIP / EE / other processes |
| Express Entry | `/immigration/express-entry` | Stub |
| AAIP | `/immigration/aaip` | Expired profile snapshot + portal credentials |

### Documents

| Item | Path | Notes |
|------|------|--------|
| IELTS (English) | `/immigration/documents/ielts-english` | Current TRF + previous test as reference only |
| Education | `/immigration/documents/education` | High school + link to WES |
| WES | `/immigration/documents/education/wes` | ECA login, report PDF, 5-year IRCC validity |
| Work history | `/immigration/documents/work-history` | Schedule A table + reference letters |
| Identity & family | `/immigration/documents/identity-family` | Passport, marriage, birth certificates |

Portal passwords on private pages use Show/Hide. Secrets are stored in the repo by design for personal use; the admin gate is client-side only (not bank-grade).

Old `/documents` URLs redirect into `/immigration/documents`.

## Private portfolio shares

| Company | Path | Notes |
|---------|------|--------|
| Kanopi | `/share/kanopi` | Own share password for external recipients |

Add future company shares under `/share/:company` and list them in `PRIVATE_PORTFOLIO_SHARES` (`src/content/admin.ts`).

Private pages redirect to `/admin` if the admin session is not unlocked.
