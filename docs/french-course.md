# French course

Private page: `/study/french`. It is linked from the admin hub and stays up while the public site is in maintenance mode.

The course is in Portuguese and French. Each published week has seven days (Monday through Sunday), a short quiz on the day, and a written exam at the bottom. Sunday is the recap. Accents, capital letters, and punctuation do not change the exam grade. Short words are not fuzzy-matched, so `six` and `dix` stay different.

## Weeks

| Week | Title | What is on the site |
|------|--------|---------------------|
| 1 | Bonjour — primeiro contato | Lessons, quizzes, written exam, and continuous audio for every day |
| 2 | Ma journée | Lessons, review questions, quizzes, written exam, and continuous audio for every day |
| 3 | Chez moi | Lessons, review questions, quizzes, written exam, and continuous audio for every day |
| 4–8 | Later themes | Listed on the page as “Em breve” |

Open a published week from the roadmap. The Play button starts the day on screen. If that day has no audio file, the player says so instead of starting week 1. Weeks 1, 2, and 3 each have one file per day, so playback continues from Sunday of one week into Monday of the next. If the phone had already marked that Sunday as the end of the published audio, Play starts the next published Monday instead of starting week 1 over. “Segunda desta semana, até o fim” starts Monday of the week on screen and keeps going through later days. Arrow keys move between the days on screen.

Week 2 covers the days of the week, today / tomorrow / yesterday, and a simple day: morning, work, evening, and `puis`. It does not teach clock time. That stays on the later “Le temps” week. The written exam asks for all seven weekdays, including mardi and jeudi. Friday’s quiz asks for `ma journée`.

Week 3 is the house and the family: rooms, `j’habite` (Calgary, a house, chez moi), `mon` / `ma`, and `il y a`. It does not teach clock time either. The written exam keeps `la fille` and `la famille` apart, and `mon père` is not accepted as `le père`. A passed week with nothing left to review names the next published week when one exists.

From Tuesday on, each day quiz includes one review question from an earlier day (id ending in `-rev`).

## After an exam

The last attempt is stored in this browser (`french-course-progress-v2`). A pass is kept if a later attempt scores lower. Missed topics from the latest attempt stay listed.

- **Revisar o que errou** drills only those topics and can open the matching day. It does not change the saved score. A new attempt replaces that drill, so answers from the previous missed set do not stay on screen.
- Typed exam answers are kept in `examDraft` if the page reloads. A blank field is removed from the draft.

Lesson playback position is separate (`french-lesson-player-v1`).

## Checks

```bash
npm run test:french
npm run test:documents
```

`test:french` grades answers, checks that every published day has a real quiz, and checks the lesson audio files with `ffprobe`.

## Audio

Published lesson audio is one MP3 per day, built with Microsoft Edge neural voices (French `fr-FR-DeniseNeural`, Brazilian Portuguese `pt-BR-FranciscaNeural`). No API key.

```bash
npm run french-lessons
```

That rewrites `src/assets/french-audio/lessons/` and `src/content/frenchCourse/lessonManifest.json` for published days whose text changed. Days that already match are left as they are. Run it after adding or editing a published week.
