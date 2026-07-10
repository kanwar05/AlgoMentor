import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import DailyPracticeQueue from "../src/models/DailyPracticeQueue.js";
import { buildDailyQueue, calculateQueueAnalytics, updateQueueItem } from "../src/services/todayService.js";

const recommendations = [
  { problemId: "coin-change", title: "Coin Change", platform: "LeetCode", difficulty: "Medium", topics: ["Dynamic Programming"], companies: ["Amazon"], score: 12 },
  { problemId: "trapping-rain-water", title: "Trapping Rain Water", platform: "LeetCode", difficulty: "Hard", topics: ["Array"], companies: ["Google"], score: 10 },
  { problemId: "two-sum", title: "Two Sum", platform: "LeetCode", difficulty: "Easy", topics: ["Array"], companies: ["Google"], score: 4 }
];

test("daily queue prioritizes revision, weakest topic, progression, and mock interview", () => {
  const revisionTaskId = new mongoose.Types.ObjectId();
  const items = buildDailyQueue({
    revisionPlan: { days: [{ tasks: [{ id: revisionTaskId, problemId: new mongoose.Types.ObjectId(), title: "Number of Islands", difficulty: "Medium", topics: ["Graph"] }] }] },
    recommendations,
    weakTopics: [{ topic: "Dynamic Programming" }],
    targetCompany: "Google"
  });
  assert.deepEqual(items.map((item) => item.type), ["revision", "weak_topic", "stretch", "mock_interview"]);
  assert.equal(items[1].title, "Coin Change");
  assert.equal(items[2].title, "Trapping Rain Water");
  assert.equal(items[2].companies.includes("Google"), true);
});

test("queue item mutations update completion while skipped work earns no completion", () => {
  const queue = new DailyPracticeQueue({
    userId: new mongoose.Types.ObjectId(), date: "2026-07-10",
    items: [
      { type: "weak_topic", title: "Coin Change", difficulty: "Medium", estimatedMinutes: 35 },
      { type: "mock_interview", title: "Mock", difficulty: "Mixed", estimatedMinutes: 45 }
    ]
  });
  updateQueueItem(queue, queue.items[0]._id, "complete", 28);
  updateQueueItem(queue, queue.items[1]._id, "skip");
  assert.equal(queue.completion, 50);
  assert.equal(queue.status, "completed");
  assert.equal(queue.items[0].timeSpentMinutes, 28);
});

test("queue analytics calculate completion, time, skips, and longest perfect streak", () => {
  const analytics = calculateQueueAnalytics([
    { date: "2026-07-08", completion: 100, items: [{ status: "completed", timeSpentMinutes: 20 }] },
    { date: "2026-07-09", completion: 100, items: [{ status: "completed", timeSpentMinutes: 40 }] },
    { date: "2026-07-10", completion: 0, items: [{ status: "skipped" }] }
  ]);
  assert.deepEqual(analytics, { completionPercent: 67, averageTimeMinutes: 30, skippedRatio: 33, longestStreak: 2 });
});

test("DailyPracticeQueue enforces one queue per user and date at the schema level", () => {
  const indexes = DailyPracticeQueue.schema.indexes();
  const dailyIndex = indexes.find(([fields]) => fields.userId === 1 && fields.date === 1);
  assert.equal(dailyIndex?.[1]?.unique, true);
});
