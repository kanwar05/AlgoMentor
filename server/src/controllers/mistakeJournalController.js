import mongoose from "mongoose";
import MistakeJournal, { MISTAKE_TYPES } from "../models/MistakeJournal.js";
import Problem from "../models/Problem.js";
import SyncedProblem from "../models/SyncedProblem.js";
import { buildJournalAnalytics } from "../services/mistakeJournalService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { escapeRegex } from "./problemController.js";

const editableFields = ["mistakeType", "wrongAssumption", "patternMissed", "timeWasted", "confidenceBefore", "confidenceAfter", "recognitionCue", "lessonLearned", "nextRevisionDate"];
const sanitize = (body) => Object.fromEntries(editableFields.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));
const snapshot = (entry) => ({ ...Object.fromEntries(editableFields.map((key) => [key, entry[key]])), changedAt: new Date() });

export const listJournalEntries = asyncHandler(async (req, res) => {
  const { search = "", mistakeType, topic, due, page = 1, limit = 20 } = req.query;
  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const filter = { user: req.user._id };
  if (String(search).trim()) filter.problemTitle = { $regex: escapeRegex(String(search).trim().slice(0, 100)), $options: "i" };
  if (mistakeType) filter.mistakeType = mistakeType;
  if (topic) filter.topics = topic;
  if (due === "true") filter.nextRevisionDate = { $lte: new Date() };
  const [entries, total] = await Promise.all([
    MistakeJournal.find(filter).sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit).lean(),
    MistakeJournal.countDocuments(filter)
  ]);
  res.json({ entries, pagination: { total, page: safePage, limit: safeLimit, pages: Math.ceil(total / safeLimit) } });
});

export const getJournalAnalytics = asyncHandler(async (req, res) => {
  const entries = await MistakeJournal.find({ user: req.user._id }).select("mistakeType topics timeWasted confidenceBefore confidenceAfter nextRevisionDate createdAt").lean();
  res.json(buildJournalAnalytics(entries));
});

export const createJournalEntry = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.body.problem)) throw new HttpError(400, "Valid problem is required");
  const source = req.body.problemSource === "synced" ? "synced" : "manual";
  const problem = source === "synced"
    ? await SyncedProblem.findOne({ _id: req.body.problem, userId: req.user._id }).lean()
    : await Problem.findOne({ _id: req.body.problem, user: req.user._id }).lean();
  if (!problem) throw new HttpError(404, "Problem not found");
  if (!MISTAKE_TYPES.includes(req.body.mistakeType)) throw new HttpError(400, "Invalid mistake type");
  const entry = await MistakeJournal.create({ ...sanitize(req.body), user: req.user._id, problem: problem._id, problemSource: source, problemTitle: problem.title, topics: problem.topics || [] });
  res.status(201).json({ entry });
});

export const updateJournalEntry = asyncHandler(async (req, res) => {
  const entry = await MistakeJournal.findOne({ _id: req.params.id, user: req.user._id });
  if (!entry) throw new HttpError(404, "Journal entry not found");
  entry.editHistory.push(snapshot(entry));
  Object.assign(entry, sanitize(req.body));
  await entry.save();
  res.json({ entry });
});

export const deleteJournalEntry = asyncHandler(async (req, res) => {
  const entry = await MistakeJournal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!entry) throw new HttpError(404, "Journal entry not found");
  res.status(204).send();
});
