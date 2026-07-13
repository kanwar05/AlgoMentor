import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import MistakeJournal from "../src/models/MistakeJournal.js";
import { buildJournalAnalytics, journalRecommendationSignals } from "../src/services/mistakeJournalService.js";
import { recommendProblems } from "../src/services/recommendationService.js";

const validEntry = { user: new mongoose.Types.ObjectId(), problem: new mongoose.Types.ObjectId(), problemTitle: "Two Sum", topics: ["Array"], mistakeType: "Wrong assumption", confidenceBefore: 25, confidenceAfter: 80, lessonLearned: "Check complements", nextRevisionDate: new Date() };

test("journal model validates the complete reflection contract", () => {
  assert.equal(new MistakeJournal(validEntry).validateSync(), undefined);
  const invalid = new MistakeJournal({ ...validEntry, confidenceAfter: 101 });
  assert.match(invalid.validateSync().message, /confidenceAfter/);
});

test("journal analytics identify common, weak, repeated and trend signals", () => {
  const entries = [
    { ...validEntry, createdAt: new Date("2026-06-01"), timeWasted: 20 },
    { ...validEntry, createdAt: new Date("2026-07-01"), timeWasted: 10 }
  ];
  const result = buildJournalAnalytics(entries, new Date("2026-07-13"));
  assert.equal(result.totalEntries, 2);
  assert.equal(result.mostCommonMistakes[0].count, 2);
  assert.equal(result.weakConcepts[0].name, "Array");
  assert.equal(result.repeatMistakes[0].count, 2);
  assert.equal(result.trend.length, 2);
  assert.equal(result.averageConfidenceGain, 55);
});

test("journal signals boost recommendations that exercise mistake topics", () => {
  const signals = journalRecommendationSignals([{ mistakeType: "Pattern recognition", topics: ["Array"], timeWasted: 40 }]);
  const baseline = recommendProblems([], [], "Other");
  const adapted = recommendProblems([], [], "Other", [], signals);
  const before = baseline.find((item) => item.problemId === "container-with-most-water");
  const after = adapted.find((item) => item.problemId === "container-with-most-water");
  assert.ok(after.score > before.score);
  assert.match(after.reason, /mistake journal/i);
});
