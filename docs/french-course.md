# French course

Private page: `/study/french`. It is linked from the admin hub and stays up while the public site is in maintenance mode.

The course is in Portuguese and French. Each published week has seven days (Monday through Sunday), a short quiz on the day, and a written exam at the bottom. Sunday is the recap. Accents, capital letters, and punctuation do not change the exam grade. Short words are not fuzzy-matched, so `six` and `dix` stay different.

## Weeks

| Week | Title | What is on the site |
|------|--------|---------------------|
| 1 | Bonjour — primeiro contato | Lessons, quizzes, written exam, and continuous audio for every day |
| 2 | Ma journée | Lessons, review questions, quizzes, written exam, and continuous audio for every day |
| 3 | Chez moi | Lessons, review questions, quizzes, written exam, and continuous audio for every day |
| 4 | Au travail | Lessons, review questions, quizzes, written exam, and continuous audio for every day |
| 5–8 | Later themes | Listed on the page as “Em breve” |

Open a published week from the roadmap. The Play button starts the day on screen. If that day has no audio file, the player says so instead of starting week 1. Weeks 1, 2, 3, and 4 each have one file per day, so playback continues from Sunday of one week into Monday of the next. If the phone had already marked a Sunday as the end of the published audio, Play starts the next published day instead of starting week 1 over. “Segunda desta semana, até o fim” starts Monday of the week on screen and keeps going through later days. Tap a line in the script to hear that phrase again.

Week 2 covers the days of the week, today / tomorrow / yesterday, and a simple day: morning, work, evening, and `puis`. It does not teach clock time. That stays on the later “Le temps” week. The written exam asks for all seven weekdays, including mardi and jeudi. Friday’s quiz asks for `ma journée`.

Week 3 is the house and the family: rooms, `j’habite`, `mon` / `ma` / `mes`, `dans` and `sur`, and `chez moi`. It does not teach clock time either. `Ma femme` and `mon fils` are different answers. `Chez moi` is not `je rentre à la maison`. The written exam asks for the room with its article, so `le salon` and `la chambre` stay different.

Week 4 is work in Calgary: `je suis designer` (no article), `au bureau`, `mon collègue` / `ma collègue`, the computer and email, `j’ai une réunion`, and `je peux vous aider`. It does not teach clock time. That stays on the later “Le temps” week. `Je suis designer` is not `je suis le designer`. `Je travaille à Calgary` is not `au Calgary`. `Ma collègue` is not `mon collègue`. `J’ai une réunion` is not `je suis une réunion`. `Je peux vous aider` is not `je peux vous aidez`. The written exam asks for the office with its article, so `le bureau` and `la réunion` stay different.

From Tuesday on, each day quiz includes one review question from an earlier day (id ending in `-rev`).

## After an exam

The last attempt is stored in this browser (`french-course-progress-v2`). A pass is kept if a later attempt scores lower. Missed topics from the latest attempt stay listed.

- **Revisar o que errou** drills only those topics and can open the matching day. It does not change the saved score.
- Typed exam answers are kept in `examDraft` if the page reloads. A blank field is removed from the draft.
- Editing an answer hides the correction on that attempt until you grade again. The saved score stays until the next submit. The review drill does the same with its practice score.
- The day quiz is kept too (`quizAnswers`, `quizSubmitted`). A reload shows the same choices and, if it was already checked, the score. The writing box is French and does not use the phone’s autocorrect.
- A perfect pass names the next published week. The last published week still says the following audio is not on the site yet.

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
