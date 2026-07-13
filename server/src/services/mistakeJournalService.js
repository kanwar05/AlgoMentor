import { normalizeTopics } from "../utils/topicNormalizer.js";

export function journalRecommendationSignals(entries = []) {
  const topicWeights = {};
  const mistakeCounts = {};
  for (const entry of entries) {
    mistakeCounts[entry.mistakeType] = (mistakeCounts[entry.mistakeType] || 0) + 1;
    const repeatBoost = Math.min(mistakeCounts[entry.mistakeType], 3);
    for (const topic of normalizeTopics(entry.topics || [])) {
      topicWeights[topic] = (topicWeights[topic] || 0) + 2 + repeatBoost + Math.min((entry.timeWasted || 0) / 20, 3);
    }
  }
  return { topicWeights, mistakeCounts };
}

export function buildJournalAnalytics(entries = [], now = new Date()) {
  const typeCounts = {};
  const conceptCounts = {};
  const repeatKeys = {};
  const monthCounts = {};
  let confidenceGain = 0;
  let totalTimeWasted = 0;
  entries.forEach((entry) => {
    typeCounts[entry.mistakeType] = (typeCounts[entry.mistakeType] || 0) + 1;
    (entry.topics || []).forEach((topic) => { conceptCounts[topic] = (conceptCounts[topic] || 0) + 1; });
    const key = `${entry.mistakeType}:${(entry.topics || ["General"])[0]}`;
    repeatKeys[key] = (repeatKeys[key] || 0) + 1;
    const month = new Date(entry.createdAt).toISOString().slice(0, 7);
    monthCounts[month] = (monthCounts[month] || 0) + 1;
    confidenceGain += entry.confidenceAfter - entry.confidenceBefore;
    totalTimeWasted += entry.timeWasted || 0;
  });
  const ranked = (record) => Object.entries(record).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  return {
    totalEntries: entries.length,
    dueForRevision: entries.filter((entry) => new Date(entry.nextRevisionDate) <= now).length,
    averageConfidenceGain: entries.length ? Math.round(confidenceGain / entries.length) : 0,
    totalTimeWasted,
    mostCommonMistakes: ranked(typeCounts),
    weakConcepts: ranked(conceptCounts),
    repeatMistakes: ranked(repeatKeys).filter((item) => item.count > 1),
    trend: ranked(monthCounts).sort((a, b) => a.name.localeCompare(b.name))
  };
}
