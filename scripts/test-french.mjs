import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const grade = await import(pathToFileURL(join(root, "src/lib/gradeFrenchAnswer.ts")).href);
const resume = await import(pathToFileURL(join(root, "src/lib/frenchResume.ts")).href);
const quiz = await import(pathToFileURL(join(root, "src/lib/quizSession.ts")).href);

const { normalizeFrenchAnswer, matchFrenchAnswer, gradeWeekExam, nextExamRecord, nextExamDraft, requiredToPass } = grade;
const { resumePoint } = resume;
const { nextQuizSession, quizItemIds } = quiz;

assert.equal(normalizeFrenchAnswer("  Ça   VA ? "), "ca va");
assert.equal(normalizeFrenchAnswer("Je m’appelle Pedro."), "je mappelle pedro");
assert.equal(normalizeFrenchAnswer("S'il vous plaît"), "sil vous plait");
assert.equal(normalizeFrenchAnswer("Comment vous appelez-vous ?"), "comment vous appelez vous");

assert.equal(matchFrenchAnswer("BONJOUR!", ["bonjour"]), "exact");
assert.equal(matchFrenchAnswer("ca va", ["ça va"]), "exact");
assert.equal(matchFrenchAnswer("je m'appelle Pedro", ["je m'appelle Pedro"]), "exact");
assert.equal(matchFrenchAnswer("silvousplait", ["s'il vous plaît"]), "exact");
assert.equal(matchFrenchAnswer("enchanté", ["enchanté"]), "exact");
assert.equal(matchFrenchAnswer("enchantee", ["enchanté"]), "miss");
assert.equal(matchFrenchAnswer("six", ["dix"]), "miss");
assert.equal(matchFrenchAnswer("7", ["sept"]), "miss");
assert.equal(matchFrenchAnswer("Sept", ["sept"]), "exact");
assert.equal(matchFrenchAnswer("", ["bonjour"]), "miss");
assert.equal(matchFrenchAnswer("je mapelle pedro", ["je m'appelle Pedro"]), "miss");

const exam = {
  passRatio: 0.75,
  items: [
    { id: "a", prompt: "oi", accept: ["bonjour"], answer: "Bonjour", review: "Segunda — cumprimentos" },
    { id: "b", prompt: "7", accept: ["sept"], answer: "sept", review: "Quinta — números", strict: true },
    { id: "c", prompt: "10", accept: ["dix"], answer: "dix", review: "Quinta — números", strict: true },
    { id: "d", prompt: "nome", accept: ["je m'appelle Pedro"], answer: "Je m'appelle Pedro", review: "Terça — je m'appelle" },
  ],
};
assert.equal(requiredToPass(4, 0.75), 3);
const passed = gradeWeekExam(exam, { a: "Bonjour!", b: "sept", c: "dix", d: "Je m’appelle Pedro" });
assert.equal(passed.score, 4);
assert.equal(passed.passed, true);
assert.deepEqual(passed.reviews, []);

const failed = gradeWeekExam(exam, { a: "salut", b: "7", c: "dix", d: "je suis pedro" });
assert.equal(failed.score, 1);
assert.equal(failed.passed, false);
assert.deepEqual(failed.reviews, ["Segunda — cumprimentos", "Quinta — números", "Terça — je m'appelle"]);

assert.deepEqual(resumePoint([100, 100, 100], 0, 40), { index: 0, time: 40, finished: false });
assert.deepEqual(resumePoint([100, 100, 100], 0, 99), { index: 1, time: 0, finished: false });
assert.deepEqual(resumePoint([100, 100], 1, 99), { index: 1, time: 0, finished: true });
assert.deepEqual(resumePoint([], 0, 0), { index: 0, time: 0, finished: true });

const { playbackResume } = resume;
const weekLengths = [100, 100, 100, 100, 100, 100, 100, 100];
assert.deepEqual(
  playbackResume(weekLengths, { index: 6, time: 90, finished: true }),
  { index: 7, time: 0 },
);
assert.equal(playbackResume(weekLengths.slice(0, 7), { index: 6, time: 90, finished: true }), null);
assert.deepEqual(
  playbackResume(weekLengths, { index: 2, time: 40, finished: false }),
  { index: 2, time: 40 },
);
assert.deepEqual(
  playbackResume(weekLengths, { index: 6, time: 99, finished: false }),
  { index: 7, time: 0 },
);
assert.equal(playbackResume(weekLengths, { index: -1, time: 0, finished: false }), null);

const monday = [{ id: "w1d1-q1" }, { id: "w1d1-q2" }];
const tuesday = [{ id: "w1d2-q1" }, { id: "w1d2-q2" }];
const mondaySession = {
  itemIds: quizItemIds(monday),
  answers: { "w1d1-q1": 1 },
  submitted: true,
};
assert.equal(nextQuizSession(mondaySession, monday), mondaySession);
const tuesdaySession = nextQuizSession(mondaySession, tuesday);
assert.deepEqual(tuesdaySession, { itemIds: quizItemIds(tuesday), answers: {}, submitted: false });
assert.notEqual(tuesdaySession.itemIds, mondaySession.itemIds);

const partial = gradeWeekExam(exam, { a: "Bonjour!", b: "sept", c: "six", d: "Je m’appelle Pedro" });
assert.equal(partial.score, 3);
assert.equal(partial.passed, true);
assert.deepEqual(partial.reviews, ["Quinta — números"]);
const savedPartial = nextExamRecord(undefined, partial, "2026-12-01T00:00:00.000Z");
assert.equal(savedPartial.passed, true);
assert.deepEqual(savedPartial.reviews, ["Quinta — números"]);
const savedPerfect = nextExamRecord(savedPartial, passed, "2026-12-02T00:00:00.000Z");
assert.equal(savedPerfect.passed, true);
assert.equal(savedPerfect.bestScore, 4);
assert.deepEqual(savedPerfect.reviews, []);
assert.deepEqual(nextExamDraft(undefined, "w1-bonjour", "  Bonjour "), { "w1-bonjour": "  Bonjour " });
assert.deepEqual(nextExamDraft({ "w1-bonjour": "Bonjour", "w1-sept": "sept" }, "w1-bonjour", "   "), {
  "w1-sept": "sept",
});
assert.deepEqual(nextExamDraft({ "w1-sept": "sept" }, "w1-sept", "Sept"), { "w1-sept": "Sept" });

const savedRetry = nextExamRecord(savedPerfect, failed, "2026-12-03T00:00:00.000Z");
assert.equal(savedRetry.passed, true);
assert.equal(savedRetry.bestScore, 4);
assert.equal(savedRetry.lastScore, 1);
assert.ok(savedRetry.reviews.length > 0);

const { week01Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week01Exam.ts")).href);
const { week02Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week02Exam.ts")).href);
const { week03Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week03Exam.ts")).href);
const { week01 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week01.ts")).href);
const { week02 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week02.ts")).href);
const { week03 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week03.ts")).href);
const { lessonPlayAction, lessonPlayLabel, canStartNextLesson } = await import(
  pathToFileURL(join(root, "src/lib/lessonPlayAction.ts")).href
);
const { dayIdForReviewLabel, examItemsForReviews, reviewDrillKey } = await import(
  pathToFileURL(join(root, "src/lib/frenchReview.ts")).href
);
const { passedExamMessage } = await import(pathToFileURL(join(root, "src/lib/examResultCopy.ts")).href);
const { nextDayIndex } = await import(pathToFileURL(join(root, "src/lib/frenchDayNav.ts")).href);

function accepts(id, given) {
  const item = week01Exam.items.find((row) => row.id === id);
  assert.ok(item, id);
  return matchFrenchAnswer(given, item.accept);
}

assert.equal(accepts("w1-bonjour", "Bonjour madame"), "exact");
assert.equal(accepts("w1-commentu", "Comment t'appelles-tu ?"), "exact");
assert.equal(accepts("w1-commentvous", "Comment vous vous appelez ?"), "exact");
assert.equal(accepts("w1-cavabien", "Ça va bien, merci"), "exact");
assert.equal(accepts("w1-salut", "Salut"), "exact");
assert.equal(accepts("w1-abientot", "a bientot"), "exact");
assert.equal(accepts("w1-oui", "Oui"), "exact");
assert.equal(accepts("w1-non", "non"), "exact");
assert.equal(accepts("w1-enchantee", "Enchantée"), "exact");
assert.equal(accepts("w1-enchantee", "enchante"), "miss");
assert.equal(accepts("w1-enchante", "enchantee"), "miss");
assert.equal(accepts("w1-excusez", "Excusez-moi"), "exact");
assert.equal(accepts("w1-deux", "deux"), "exact");
assert.equal(accepts("w1-cinq", "cinq"), "exact");
assert.equal(accepts("w1-huit", "huit"), "exact");
assert.equal(accepts("w1-huit", "sept"), "miss");
assert.equal(accepts("w1-neuf", "neuf"), "exact");
assert.equal(week01Exam.items.length, 33);
assert.equal(requiredToPass(week01Exam.items.length, week01Exam.passRatio), 25);

const reviewDays = new Set(["tue", "wed", "thu", "fri", "sat", "sun"]);
const publishedWeeks = [week01, week02, week03].filter((week) => week.published);
assert.ok(publishedWeeks.length >= 2, "week 2 should be published");
const lessonManifest = JSON.parse(
  readFileSync(join(root, "src/content/frenchCourse/lessonManifest.json"), "utf8"),
);
for (const week of publishedWeeks) {
  assert.equal(week.days.length, 7, `week ${week.week} days`);
  assert.ok(week.exam && week.exam.items.length >= 20, `week ${week.week} exam`);
  const ids = new Set();
  for (const day of week.days) {
    assert.ok(day.quiz.length >= 3, `${week.week} ${day.id}`);
    assert.ok(day.lessonAudio.length > 15, `${week.week} ${day.id} lesson`);
    assert.ok(day.vocab.length >= 4, `${week.week} ${day.id} vocab`);
    for (const question of day.quiz) {
      assert.equal(typeof question.explain, "string", question.id);
      assert.ok(question.explain.length > 20, question.id);
      assert.ok(question.correctIndex >= 0 && question.correctIndex < question.options.length, question.id);
      assert.equal(new Set(question.options).size, question.options.length, question.id);
      assert.equal(ids.has(question.id), false, question.id);
      ids.add(question.id);
    }
    if (reviewDays.has(day.id)) {
      assert.equal(
        day.quiz.some((question) => question.id.endsWith("-rev")),
        true,
        `${week.week} ${day.id}`,
      );
    } else {
      assert.equal(
        day.quiz.some((question) => question.id.endsWith("-rev")),
        false,
        `${week.week} ${day.id} should not open with review`,
      );
    }
    const track = lessonManifest.tracks.find((row) => row.week === week.week && row.dayId === day.id);
    assert.ok(track, `week ${week.week} ${day.id} has no lesson audio`);
  }
}

assert.equal(week02Exam.items.length, 26);
assert.equal(requiredToPass(week02Exam.items.length, week02Exam.passRatio), 20);
function acceptsWeek2(id, given) {
  const item = week02Exam.items.find((row) => row.id === id);
  assert.ok(item, id);
  return matchFrenchAnswer(given, item.accept);
}
assert.equal(acceptsWeek2("w2-lundi", "Lundi"), "exact");
assert.equal(acceptsWeek2("w2-mardi", "Mardi"), "exact");
assert.equal(acceptsWeek2("w2-jeudi", "Jeudi"), "exact");
assert.equal(acceptsWeek2("w2-mardi", "mercredi"), "miss");
assert.equal(acceptsWeek2("w2-jeudi", "vendredi"), "miss");
assert.equal(acceptsWeek2("w2-cestlundi", "Aujourd'hui, c'est lundi."), "exact");
assert.equal(acceptsWeek2("w2-leve", "Je me leve"), "exact");
assert.equal(acceptsWeek2("w2-vais", "Je vais au travail"), "exact");
assert.equal(acceptsWeek2("w2-vais", "Je rentre à la maison"), "miss");
assert.equal(acceptsWeek2("w2-bonnenuit", "Bonne nuit"), "exact");
assert.equal(acceptsWeek2("w2-bonnenuit", "Bonsoir"), "miss");
assert.equal(acceptsWeek2("w2-journee", "Le matin, je me lève. Puis je vais au travail."), "exact");
assert.equal(acceptsWeek2("w2-petitdej", "je prends le petit déjeuner"), "exact");

assert.equal(lessonPlayAction({ status: "playing", trackIndex: 1, hasResume: true }), "pause");
assert.equal(lessonPlayAction({ status: "paused", trackIndex: 1, hasResume: true }), "resume");
assert.equal(lessonPlayAction({ status: "idle", trackIndex: -1, hasResume: true }), "resume-saved");
assert.equal(lessonPlayAction({ status: "idle", trackIndex: -1, hasResume: false }), "play-day");
assert.equal(lessonPlayAction({ status: "ended", trackIndex: 6, hasResume: false }), "play-day");
assert.equal(lessonPlayAction({ status: "paused", trackIndex: -1, hasResume: false }), "play-day");
assert.equal(lessonPlayLabel("pause", "Segunda", ""), "Pausar a lição");
assert.equal(lessonPlayLabel("play-day", "Terça", ""), "Tocar Terça do início");
assert.equal(lessonPlayLabel("resume-saved", "Segunda", "Domingo · Prova"), "Continuar em Domingo · Prova");
assert.equal(canStartNextLesson(-1, 21), true);
assert.equal(canStartNextLesson(20, 21), false);
assert.equal(canStartNextLesson(0, 0), false);
assert.equal(nextDayIndex(7, 0, "ArrowRight"), 1);
assert.equal(nextDayIndex(7, 0, "ArrowLeft"), 6);
assert.equal(nextDayIndex(7, 3, "Home"), 0);
assert.equal(nextDayIndex(7, 3, "End"), 6);
assert.equal(nextDayIndex(7, 3, "Enter"), null);
assert.equal(
  passedExamMessage([], { week: 2, title: "Ma journée" }),
  "Esta semana ficou. Semana 2 · Ma journée já está publicada, com áudio.",
);
assert.equal(
  passedExamMessage([], null),
  "Esta semana ficou. A próxima semana entra aqui quando o áudio estiver publicado.",
);
assert.equal(passedExamMessage(["Segunda — a casa"], null), "Passou. Ainda vale rever: Segunda — a casa.");
assert.equal(reviewDrillKey(3, ["Segunda — a casa", "Terça — onde moro"]), "3:Segunda — a casa\nTerça — onde moro");
assert.notEqual(reviewDrillKey(3, ["Segunda — a casa"]), reviewDrillKey(3, ["Terça — onde moro"]));

assert.equal(dayIdForReviewLabel("Segunda — cumprimentos"), "mon");
assert.equal(dayIdForReviewLabel("Terça — je m'appelle"), "tue");
assert.equal(dayIdForReviewLabel("Quinta — números"), "thu");
assert.equal(dayIdForReviewLabel("Sábado — aujourd'hui"), "sat");
assert.equal(dayIdForReviewLabel("Semana 1 — cumprimentos"), null);
assert.equal(dayIdForReviewLabel(""), null);
const missedNumbers = examItemsForReviews(week01Exam.items, ["Quinta — números"]);
assert.ok(missedNumbers.length >= 4);
assert.ok(missedNumbers.every((item) => item.review === "Quinta — números"));
assert.equal(examItemsForReviews(week01Exam.items, []).length, 0);
assert.equal(examItemsForReviews(week02Exam.items, ["não existe"]).length, 0);
const missedMorning = examItemsForReviews(week02Exam.items, ["Terça — manhã"]);
assert.ok(missedMorning.length >= 3);
assert.equal(dayIdForReviewLabel(missedMorning[0].review), "tue");

assert.equal(week03Exam.items.length, 26);
assert.equal(requiredToPass(week03Exam.items.length, week03Exam.passRatio), 20);
function acceptsWeek3(id, given) {
  const item = week03Exam.items.find((row) => row.id === id);
  assert.ok(item, id);
  return matchFrenchAnswer(given, item.accept);
}
assert.equal(acceptsWeek3("w3-maison", "La maison"), "exact");
assert.equal(acceptsWeek3("w3-bain", "la salle de bain"), "exact");
assert.equal(acceptsWeek3("w3-bain", "la cuisine"), "miss");
assert.equal(acceptsWeek3("w3-calgary", "J'habite à Calgary"), "exact");
assert.equal(acceptsWeek3("w3-calgary", "Je travaille à Calgary"), "miss");
assert.equal(acceptsWeek3("w3-dans", "J'habite dans une maison"), "exact");
assert.equal(acceptsWeek3("w3-chezmoi", "Chez moi"), "exact");
assert.equal(acceptsWeek3("w3-mere", "la mère"), "exact");
assert.equal(acceptsWeek3("w3-mere", "le père"), "miss");
assert.equal(acceptsWeek3("w3-fille", "la fille"), "exact");
assert.equal(acceptsWeek3("w3-fille", "la famille"), "miss");
assert.equal(acceptsWeek3("w3-fils", "le fils"), "exact");
assert.equal(acceptsWeek3("w3-fils", "la fille"), "miss");
assert.equal(acceptsWeek3("w3-monpere", "Mon père"), "exact");
assert.equal(acceptsWeek3("w3-monpere", "le père"), "miss");
assert.equal(acceptsWeek3("w3-mamere", "Ma mère"), "exact");
assert.equal(acceptsWeek3("w3-mamere", "mon mère"), "miss");
assert.equal(acceptsWeek3("w3-ilyacuisine", "Il y a une cuisine"), "exact");
assert.equal(acceptsWeek3("w3-ilyacuisine", "Il y a un salon"), "miss");
assert.equal(acceptsWeek3("w3-ilyasalon", "Il y a un salon"), "exact");
assert.equal(acceptsWeek3("w3-scene", "Chez moi, j'habite avec ma famille."), "exact");
assert.equal(dayIdForReviewLabel("Segunda — a casa"), "mon");
assert.equal(dayIdForReviewLabel("Terça — onde moro"), "tue");
assert.equal(dayIdForReviewLabel("Quarta — mon e ma"), "wed");
assert.equal(dayIdForReviewLabel("Quinta — il y a"), "thu");
assert.equal(dayIdForReviewLabel("Sexta — chez moi"), "fri");
const missedHouse = examItemsForReviews(week03Exam.items, ["Segunda — a casa"]);
assert.ok(missedHouse.length >= 4);
assert.ok(missedHouse.every((item) => item.review === "Segunda — a casa"));

console.log("french grade + resume tests passed");
