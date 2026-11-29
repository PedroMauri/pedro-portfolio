import assert from "node:assert/strict";
import test from "node:test";
import { answerMatches, foldAnswer, gradeExam, passMarkFor } from "../src/content/frenchCourse/gradeExam.ts";
import { week01Exam } from "../src/content/frenchCourse/week01Exam.ts";

test("foldAnswer ignores accents, case, apostrophes, hyphens, and spaces", () => {
  assert.equal(foldAnswer("  Ça Va ? "), foldAnswer("ca va"));
  assert.equal(foldAnswer("Je m'appelle Pedro"), foldAnswer("je mappelle pedro"));
  assert.equal(foldAnswer("S'il vous plaît"), foldAnswer("sil vous plait"));
  assert.equal(foldAnswer("Comment vous appelez-vous ?"), foldAnswer("comment vous appelez vous"));
  assert.equal(foldAnswer("Aujourd'hui"), foldAnswer("aujourdhui"));
  assert.equal(foldAnswer(""), "");
  assert.equal(foldAnswer("   "), "");
});

test("answerMatches rejects a different word that only shares letters loosely", () => {
  assert.equal(answerMatches("enchantée", ["enchanté"]), false);
  assert.equal(answerMatches("salut", ["salut"]), true);
  assert.equal(answerMatches("six", ["sept"]), false);
  assert.equal(answerMatches("", ["oui"]), false);
  assert.equal(answerMatches("sa va", ["ça va"]), false);
});

test("week 1 exam passes at 75% and names what to review", () => {
  const passMark = passMarkFor(week01Exam.length);
  assert.equal(week01Exam.length, 16);
  assert.equal(passMark, 12);

  const answers = Object.fromEntries(week01Exam.map((item) => [item.id, item.accept[0]]));
  const passed = gradeExam(week01Exam, answers);
  assert.equal(passed.passed, true);
  assert.equal(passed.score, 16);
  assert.equal(passed.missed.length, 0);

  const almost = { ...answers, "w1-sept": "six", "w1-huit": "neuf", "w1-dix": "six", "w1-enchante": "enchantée" };
  const failed = gradeExam(week01Exam, almost);
  assert.equal(failed.score, 12);
  assert.equal(failed.passed, true);

  almost["w1-salut"] = "bonjour";
  const below = gradeExam(week01Exam, almost);
  assert.equal(below.score, 11);
  assert.equal(below.passed, false);
  assert.ok(below.missed.some((miss) => miss.id === "w1-sept" && miss.reviewDayId === "thu"));
  assert.ok(below.missed.some((miss) => miss.answerLabel === "Salut"));
});

test("week 1 ids are unique and every item can be answered", () => {
  const ids = new Set(week01Exam.map((item) => item.id));
  assert.equal(ids.size, week01Exam.length);
  for (const item of week01Exam) {
    assert.ok(item.accept.length > 0);
    assert.ok(item.review.length > 0);
    assert.equal(answerMatches(item.answerLabel, item.accept), true);
  }
});
