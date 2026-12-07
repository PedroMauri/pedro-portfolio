import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const grade = await import(pathToFileURL(join(root, "src/lib/gradeFrenchAnswer.ts")).href);
const resume = await import(pathToFileURL(join(root, "src/lib/frenchResume.ts")).href);
const quiz = await import(pathToFileURL(join(root, "src/lib/quizSession.ts")).href);

const { normalizeFrenchAnswer, matchFrenchAnswer, gradeWeekExam, nextExamRecord, nextExamDraft, passedExamFollowUp, requiredToPass } = grade;
const { resumePoint } = resume;
const { nextQuizSession, quizItemIds, quizSessionFromSaved, quizScore } = quiz;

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

const dayQuiz = [
  { id: "w3d1-q1", options: ["a", "b", "c"], correctIndex: 1 },
  { id: "w3d1-q2", options: ["a", "b"], correctIndex: 0 },
];
const restored = quizSessionFromSaved(dayQuiz, {
  answers: { "w3d1-q1": 1, "w3d1-q2": 0, "w2d1-q1": 3, "w3d1-q1-extra": 9 },
  submitted: true,
});
assert.equal(restored.submitted, true);
assert.deepEqual(restored.answers, { "w3d1-q1": 1, "w3d1-q2": 0 });
assert.equal(quizScore(dayQuiz, restored.answers), 2);
const partialQuiz = quizSessionFromSaved(dayQuiz, { answers: { "w3d1-q1": 1 }, submitted: true });
assert.equal(partialQuiz.submitted, false, "an incomplete quiz is not shown as already graded");
assert.equal(quizSessionFromSaved(dayQuiz, { answers: { "w3d1-q1": 4 } }).answers["w3d1-q1"], undefined);
const otherDay = [{ id: "w3d2-q1", options: ["a", "b"] }];
assert.deepEqual(nextQuizSession(restored, otherDay).answers, {});
assert.deepEqual(
  nextQuizSession(restored, otherDay, { answers: { "w3d2-q1": 1 }, submitted: false }).answers,
  { "w3d2-q1": 1 },
);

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
assert.equal(
  passedExamFollowUp([], { week: 3, title: "Chez moi" }),
  "Esta semana ficou. Semana 3 · Chez moi continua o áudio.",
);
assert.equal(
  passedExamFollowUp(["Segunda — a casa"], { week: 4, title: "Au travail" }),
  "Passou. Ainda vale rever: Segunda — a casa.",
);
assert.equal(
  passedExamFollowUp([], null),
  "Esta semana ficou. O áudio da próxima fase entra aqui quando estiver publicado.",
);

const savedRetry = nextExamRecord(savedPerfect, failed, "2026-12-03T00:00:00.000Z");
assert.equal(savedRetry.passed, true);
assert.equal(savedRetry.bestScore, 4);
assert.equal(savedRetry.lastScore, 1);
assert.ok(savedRetry.reviews.length > 0);

const { week01Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week01Exam.ts")).href);
const { week02Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week02Exam.ts")).href);
const { week03Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week03Exam.ts")).href);
const { week04Exam } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week04Exam.ts")).href);
const { week01 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week01.ts")).href);
const { week02 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week02.ts")).href);
const { week03 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week03.ts")).href);
const { week04 } = await import(pathToFileURL(join(root, "src/content/frenchCourse/week04.ts")).href);
const { lessonPlayAction, cuePlayPlan } = await import(pathToFileURL(join(root, "src/lib/lessonPlayAction.ts")).href);
const { dayIdForReviewLabel, examItemsForReviews } = await import(
  pathToFileURL(join(root, "src/lib/frenchReview.ts")).href
);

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
const publishedWeeks = [week01, week02, week03, week04].filter((week) => week.published);
assert.ok(publishedWeeks.length >= 4, "week 4 should be published");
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

assert.equal(week03Exam.items.length, 27);
assert.equal(requiredToPass(week03Exam.items.length, week03Exam.passRatio), 21);
function acceptsWeek3(id, given) {
  const item = week03Exam.items.find((row) => row.id === id);
  assert.ok(item, id);
  return matchFrenchAnswer(given, item.accept);
}
assert.equal(acceptsWeek3("w3-maison", "La maison"), "exact");
assert.equal(acceptsWeek3("w3-cuisine", "la cuisine"), "exact");
assert.equal(acceptsWeek3("w3-salon", "le salon"), "exact");
assert.equal(acceptsWeek3("w3-salon", "la salon"), "miss");
assert.equal(acceptsWeek3("w3-chambre", "la chambre"), "exact");
assert.equal(acceptsWeek3("w3-chambre", "le chambre"), "miss");
assert.equal(acceptsWeek3("w3-bain", "la salle de bains"), "exact");
assert.equal(acceptsWeek3("w3-calgary", "J'habite a Calgary"), "exact");
assert.equal(acceptsWeek3("w3-femme", "ma femme"), "exact");
assert.equal(acceptsWeek3("w3-femme", "mon femme"), "miss");
assert.equal(acceptsWeek3("w3-fils", "mon fils"), "exact");
assert.equal(acceptsWeek3("w3-fils", "ma fils"), "miss");
assert.equal(acceptsWeek3("w3-deuxfils", "J'ai deux fils"), "exact");
assert.equal(acceptsWeek3("w3-mamaison", "ma maison"), "exact");
assert.equal(acceptsWeek3("w3-mamaison", "mon maison"), "miss");
assert.equal(acceptsWeek3("w3-lit", "Le lit est dans la chambre."), "exact");
assert.equal(acceptsWeek3("w3-lit", "Le lit est sur la chambre"), "miss");
assert.equal(acceptsWeek3("w3-chezmoi", "chez moi"), "exact");
assert.equal(acceptsWeek3("w3-chezmoi", "a la maison"), "miss");
assert.equal(acceptsWeek3("w3-bienvenue", "Bienvenue chez moi"), "exact");
assert.equal(acceptsWeek3("w3-nous", "Nous habitons a Calgary"), "exact");
const missedHouse = examItemsForReviews(week03Exam.items, ["Segunda — a casa"]);
assert.ok(missedHouse.length >= 4);
assert.equal(dayIdForReviewLabel(missedHouse[0].review), "mon");
assert.equal(dayIdForReviewLabel("Quarta — mon ma mes"), "wed");
assert.equal(dayIdForReviewLabel("Sexta — chez moi"), "fri");
assert.equal(dayIdForReviewLabel("Quarta — o computador"), "wed");
assert.equal(dayIdForReviewLabel("Quinta — a reunião"), "thu");
assert.equal(dayIdForReviewLabel("Sexta — ajudar"), "fri");
assert.equal(dayIdForReviewLabel("Sábado — ensaio"), "sat");
assert.equal(dayIdForReviewLabel("Semana 2 — a casa"), null);

assert.equal(week04Exam.items.length, 26);
assert.equal(requiredToPass(week04Exam.items.length, week04Exam.passRatio), 20);
function acceptsWeek4(id, given) {
  const item = week04Exam.items.find((row) => row.id === id);
  assert.ok(item, id);
  return matchFrenchAnswer(given, item.accept);
}
assert.equal(acceptsWeek4("w4-designer", "Je suis designer"), "exact");
assert.equal(acceptsWeek4("w4-designer", "Je suis le designer"), "miss");
assert.equal(acceptsWeek4("w4-calgary", "Je travaille a Calgary"), "exact");
assert.equal(acceptsWeek4("w4-calgary", "Je travaille au Calgary"), "miss");
assert.equal(acceptsWeek4("w4-bureau", "Je travaille au bureau"), "exact");
assert.equal(acceptsWeek4("w4-bureau", "Je travaille à la maison"), "miss");
assert.equal(acceptsWeek4("w4-lebureau", "le bureau"), "exact");
assert.equal(acceptsWeek4("w4-lebureau", "la bureau"), "miss");
assert.equal(acceptsWeek4("w4-collegue", "le collègue"), "exact");
assert.equal(acceptsWeek4("w4-collegue", "la collègue"), "miss");
assert.equal(acceptsWeek4("w4-colleguef", "la collègue"), "exact");
assert.equal(acceptsWeek4("w4-moncollegue", "mon collègue"), "exact");
assert.equal(acceptsWeek4("w4-moncollegue", "ma collègue"), "miss");
assert.equal(acceptsWeek4("w4-macollegue", "ma collègue"), "exact");
assert.equal(acceptsWeek4("w4-macollegue", "mon collègue"), "miss");
assert.equal(acceptsWeek4("w4-nous", "Nous travaillons"), "exact");
assert.equal(acceptsWeek4("w4-ensemble", "nous travaillons ensemble"), "exact");
assert.equal(acceptsWeek4("w4-ordinateur", "l'ordinateur"), "exact");
assert.equal(acceptsWeek4("w4-ordinateur", "la ordinateur"), "miss");
assert.equal(acceptsWeek4("w4-monordi", "mon ordinateur"), "exact");
assert.equal(acceptsWeek4("w4-monordi", "ma ordinateur"), "miss");
assert.equal(acceptsWeek4("w4-ecris", "J'écris un courriel"), "exact");
assert.equal(acceptsWeek4("w4-ecris", "Je lis un courriel"), "miss");
assert.equal(acceptsWeek4("w4-lis", "je lis mes courriels"), "exact");
assert.equal(acceptsWeek4("w4-lis", "j'écris mes courriels"), "miss");
assert.equal(acceptsWeek4("w4-reunion", "la réunion"), "exact");
assert.equal(acceptsWeek4("w4-reunion", "le réunion"), "miss");
assert.equal(acceptsWeek4("w4-jai", "J'ai une réunion"), "exact");
assert.equal(acceptsWeek4("w4-jai", "Je suis une réunion"), "miss");
assert.equal(acceptsWeek4("w4-avec", "J'ai une réunion avec ma collègue"), "exact");
assert.equal(acceptsWeek4("w4-avec", "J'ai une réunion avec mon collègue"), "miss");
assert.equal(acceptsWeek4("w4-aujourdhui", "Aujourd'hui, j'ai une réunion"), "exact");
assert.equal(acceptsWeek4("w4-peux", "je peux"), "exact");
assert.equal(acceptsWeek4("w4-aider", "Je peux vous aider ?"), "exact");
assert.equal(acceptsWeek4("w4-aider", "Je peux vous aidez"), "miss");
assert.equal(acceptsWeek4("w4-biensur", "Bien sur"), "exact");
assert.equal(acceptsWeek4("w4-biensur", "Bonjour"), "miss");
assert.equal(acceptsWeek4("w4-svp", "Oui, s'il vous plait"), "exact");
assert.equal(acceptsWeek4("w4-scene", "Je suis designer. Je travaille à Calgary. Je travaille au bureau."), "exact");
assert.equal(acceptsWeek4("w4-scene", "Je suis designer. Je rentre à la maison."), "miss");
assert.equal(acceptsWeek4("w4-vais", "Je vais au travail"), "exact");
assert.equal(acceptsWeek4("w4-vais", "Je rentre à la maison"), "miss");
const missedWork = examItemsForReviews(week04Exam.items, ["Segunda — o trabalho"]);
assert.ok(missedWork.length >= 4);
assert.equal(dayIdForReviewLabel(missedWork[0].review), "mon");
assert.equal(dayIdForReviewLabel("Semana 2 — o trabalho"), null);

assert.equal(lessonPlayAction({ status: "playing", trackIndex: 1, hasResume: true }), "pause");
assert.equal(lessonPlayAction({ status: "paused", trackIndex: 1, hasResume: true }), "resume");
assert.equal(lessonPlayAction({ status: "idle", trackIndex: -1, hasResume: true }), "resume-saved");
assert.equal(lessonPlayAction({ status: "idle", trackIndex: -1, hasResume: false }), "play-day");
assert.equal(lessonPlayAction({ status: "ended", trackIndex: 6, hasResume: false }), "play-day");
assert.equal(lessonPlayAction({ status: "paused", trackIndex: -1, hasResume: false }), "play-day");
assert.equal(
  cuePlayPlan({ trackIndex: 4, loadedWeek: 3, loadedDayId: "tue", targetWeek: 3, targetDayId: "tue" }),
  "seek",
);
assert.equal(
  cuePlayPlan({ trackIndex: 4, loadedWeek: 3, loadedDayId: "tue", targetWeek: 3, targetDayId: "wed" }),
  "load",
);
assert.equal(
  cuePlayPlan({ trackIndex: -1, loadedWeek: 0, loadedDayId: "", targetWeek: 3, targetDayId: "mon" }),
  "load",
);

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

console.log("french grade + resume tests passed");
