import DailyPracticeQueue from "../models/DailyPracticeQueue.js";
import RecommendationFeedback from "../models/RecommendationFeedback.js";
import { problemBank } from "../data/problemBank.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { generateAnalyticsFromSnapshot } from "../services/analyticsService.js";
import { loadAnalyticsSnapshot, loadRevisionCandidates, loadSolvedRecommendationProblems } from "../services/insightDataService.js";
import { recommendProblems } from "../services/recommendationService.js";
import { completeRevisionTask, generateRevisionPlan } from "../services/revisionService.js";
import { buildDailyQueue, calculateQueueAnalytics, normalizeTimezoneOffset, queueDateKey, updateQueueItem } from "../services/todayService.js";

async function generateForUser(user, date = new Date(), timezoneOffset = 0) {
  const snapshot = await loadAnalyticsSnapshot(user._id, date);
  const analytics = generateAnalyticsFromSnapshot(snapshot, user.weeklyGoal);
  const [candidates, feedback, solvedProblems] = await Promise.all([
    loadRevisionCandidates(user._id, analytics.weakTopics),
    RecommendationFeedback.find({ userId: user._id }).sort({ createdAt: -1 }).lean(),
    loadSolvedRecommendationProblems(user._id, problemBank.map((problem) => problem.title))
  ]);
  const [revisionPlan, recommendations] = await Promise.all([
    generateRevisionPlan(user._id, candidates, analytics.weakTopics, { now: date }),
    Promise.resolve(recommendProblems(solvedProblems, analytics.weakTopics, user.targetCompany, feedback))
  ]);
  const dateKey = queueDateKey(date, timezoneOffset);
  const items = buildDailyQueue({
    revisionPlan,
    recommendations,
    weakTopics: analytics.weakTopics,
    targetCompany: user.targetCompany,
    dateKey
  });
  return {
    userId: user._id,
    date: dateKey,
    items,
    estimatedMinutes: items.reduce((sum, item) => sum + item.estimatedMinutes, 0)
  };
}

async function findOrCreateQueue(user, timezoneOffset) {
  const date = queueDateKey(new Date(), timezoneOffset);
  const existing = await DailyPracticeQueue.findOne({ userId: user._id, date });
  if (existing) return existing;
  const payload = await generateForUser(user, new Date(), timezoneOffset);
  try {
    return await DailyPracticeQueue.create(payload);
  } catch (error) {
    if (error.code !== 11000) throw error;
    return DailyPracticeQueue.findOne({ userId: user._id, date });
  }
}

export const getTodayQueue = asyncHandler(async (req, res) => {
  const timezoneOffset = normalizeTimezoneOffset(req.query?.timezoneOffset);
  const queue = await findOrCreateQueue(req.user, timezoneOffset);
  const history = await DailyPracticeQueue.find({ userId: req.user._id })
    .sort({ date: -1 })
    .limit(365)
    .lean();
  res.json({ queue, analytics: calculateQueueAnalytics(history) });
});

async function mutateItem(req, res, action) {
  const timezoneOffset = normalizeTimezoneOffset(req.body?.timezoneOffset);
  const queue = await DailyPracticeQueue.findOne({ userId: req.user._id, date: queueDateKey(new Date(), timezoneOffset) });
  if (!queue) throw new HttpError(404, "Today's practice queue was not found");
  const item = queue.items.id(req.body?.itemId);
  if (!item) throw new HttpError(404, "Queue item not found");

  if (action === "complete" && item.type === "revision" && item.revisionTaskId) {
    await completeRevisionTask({
      taskId: item.revisionTaskId,
      userId: req.user._id,
      result: req.body?.result || "solved",
      timeTaken: req.body?.timeSpentMinutes === undefined ? undefined : Number(req.body.timeSpentMinutes) * 60
    });
  }
  updateQueueItem(queue, req.body?.itemId, action, req.body?.timeSpentMinutes);
  await queue.save();
  const history = await DailyPracticeQueue.find({ userId: req.user._id }).sort({ date: -1 }).limit(365).lean();
  res.json({ queue, analytics: calculateQueueAnalytics(history) });
}

export const completeTodayItem = asyncHandler((req, res) => mutateItem(req, res, "complete"));
export const skipTodayItem = asyncHandler((req, res) => mutateItem(req, res, "skip"));
