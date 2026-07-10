import { HttpError } from "../utils/httpError.js";

const difficultyRank = { Easy: 1, Medium: 2, Hard: 3 };

export function normalizeTimezoneOffset(value = 0) {
  const offset = Number(value);
  if (!Number.isFinite(offset) || offset < -840 || offset > 840) {
    throw new HttpError(400, "Timezone offset must be between -840 and 840 minutes");
  }
  return offset;
}

export const queueDateKey = (date = new Date(), timezoneOffset = 0) =>
  new Date(new Date(date).getTime() - normalizeTimezoneOffset(timezoneOffset) * 60_000).toISOString().slice(0, 10);

const estimateMinutes = (difficulty) => ({ Easy: 20, Medium: 35, Hard: 50 }[difficulty] || 30);

const recommendationItem = (type, problem, description) => ({
  type,
  title: problem.title,
  description,
  problemId: problem.problemId,
  platform: problem.platform,
  difficulty: problem.difficulty,
  topics: problem.topics || [],
  companies: problem.companies || [],
  link: problem.link || "",
  reason: problem.reason || description,
  estimatedMinutes: estimateMinutes(problem.difficulty),
  status: "pending"
});

export function buildDailyQueue({ revisionPlan, recommendations, weakTopics, targetCompany, dateKey = queueDateKey() }) {
  const items = [];
  const used = new Set();
  const due = revisionPlan?.days?.[0]?.tasks?.find((task) => !task.completed);
  if (due) {
    items.push({
      type: "revision",
      title: due.title,
      description: "Due from your adaptive revision schedule",
      problemId: String(due.problemId || ""),
      revisionTaskId: due.id,
      difficulty: due.difficulty,
      topics: due.topics || [],
      link: due.link || "",
      reason: "Due revision takes priority today",
      estimatedMinutes: Math.max(15, estimateMinutes(due.difficulty) - 10),
      status: "pending"
    });
    used.add(String(due.title).toLowerCase());
  }

  const weakest = weakTopics?.[0]?.topic;
  const available = (recommendations || []).filter((problem) => !used.has(problem.title.toLowerCase()));
  const reinforcementIndex = available.length
    ? [...dateKey].reduce((sum, character) => sum + character.charCodeAt(0), 0) % available.length
    : 0;
  const weakProblem = available.find((problem) => weakest && problem.topics?.includes(weakest)) || available[reinforcementIndex];
  if (weakProblem) {
    items.push(recommendationItem("weak_topic", weakProblem, weakest ? `Strengthens ${weakest}` : "Daily reinforcement from your unsolved problem pool"));
    used.add(weakProblem.title.toLowerCase());
  }

  const baseRank = difficultyRank[weakProblem?.difficulty] || 1;
  const stretchProblem = available
    .filter((problem) => !used.has(problem.title.toLowerCase()))
    .sort((a, b) => {
      const aProgression = difficultyRank[a.difficulty] > baseRank ? 1 : 0;
      const bProgression = difficultyRank[b.difficulty] > baseRank ? 1 : 0;
      const aCompany = a.companies?.includes(targetCompany) ? 1 : 0;
      const bCompany = b.companies?.includes(targetCompany) ? 1 : 0;
      return bProgression - aProgression || bCompany - aCompany || b.score - a.score;
    })[0];
  if (stretchProblem) {
    items.push(recommendationItem(
      "stretch",
      stretchProblem,
      stretchProblem.companies?.includes(targetCompany)
        ? `${targetCompany}-aligned difficulty progression`
        : "Progresses your current difficulty balance"
    ));
  }

  items.push({
    type: "mock_interview",
    title: `${targetCompany || "Company"} mock interview`,
    description: "Finish with a timed interview simulation",
    difficulty: "Mixed",
    topics: [],
    companies: targetCompany ? [targetCompany] : [],
    link: "/app/mock-interview",
    reason: "Reinforces recall under interview pressure",
    estimatedMinutes: 45,
    status: "pending"
  });

  return items;
}

export function summarizeQueue(queue) {
  const items = queue.items || [];
  const completed = items.filter((item) => item.status === "completed").length;
  const resolved = items.filter((item) => item.status !== "pending").length;
  const completion = items.length ? Math.round((completed / items.length) * 100) : 0;
  const status = resolved === items.length && items.length ? "completed" : resolved ? "in_progress" : "pending";
  return { completion, status, completedAt: status === "completed" ? new Date() : null };
}

export function updateQueueItem(queue, itemId, action, timeSpentMinutes) {
  if (!itemId) throw new HttpError(400, "Queue item ID is required");
  const item = queue.items.id(itemId);
  if (!item) throw new HttpError(404, "Queue item not found");
  if (item.status !== "pending") throw new HttpError(409, "Queue item has already been resolved");
  if (action === "complete") {
    const time = timeSpentMinutes === undefined ? item.estimatedMinutes : Number(timeSpentMinutes);
    if (!Number.isFinite(time) || time < 0 || time > 1440) throw new HttpError(400, "Time spent must be between 0 and 1440 minutes");
    item.status = "completed";
    item.completedAt = new Date();
    item.timeSpentMinutes = time;
  } else {
    item.status = "skipped";
    item.skippedAt = new Date();
  }
  Object.assign(queue, summarizeQueue(queue));
  return item;
}

export function calculateQueueAnalytics(queues) {
  const items = queues.flatMap((queue) => queue.items || []);
  const completed = items.filter((item) => item.status === "completed");
  const skipped = items.filter((item) => item.status === "skipped");
  const totalResolved = completed.length + skipped.length;
  let longestStreak = 0;
  let running = 0;
  [...queues].sort((a, b) => a.date.localeCompare(b.date)).forEach((queue) => {
    running = queue.completion === 100 ? running + 1 : 0;
    longestStreak = Math.max(longestStreak, running);
  });
  return {
    completionPercent: items.length ? Math.round((completed.length / items.length) * 100) : 0,
    averageTimeMinutes: completed.length
      ? Math.round(completed.reduce((sum, item) => sum + (item.timeSpentMinutes || 0), 0) / completed.length)
      : 0,
    skippedRatio: totalResolved ? Math.round((skipped.length / totalResolved) * 100) : 0,
    longestStreak
  };
}
