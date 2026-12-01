import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const grade = await import(pathToFileURL(join(root, "src/lib/gradeFrenchAnswer.ts")).href);
const resume = await import(pathToFileURL(join(root, "src/lib/frenchResume.ts")).href);
const quiz = await import(pathToFileURL(join(root, "src/lib/quizSession.ts")).href);

const { normalizeFrenchAnswer, matchFrenchAnswer, gradeWeekExam, requiredToPass } = grade;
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

console.log("french grade + resume tests passed");
