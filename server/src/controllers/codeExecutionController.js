import mongoose from "mongoose";
import CodeSubmission from "../models/CodeSubmission.js";
import Problem from "../models/Problem.js";
import SyncedProblem from "../models/SyncedProblem.js";
import { executeInDocker, validateExecutionRequest } from "../services/dockerExecutionService.js";
import { executionQueue } from "../services/executionQueue.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

async function ownedProblem(id, source, userId) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return source === "synced"
    ? SyncedProblem.findOne({ _id: id, userId }).lean()
    : Problem.findOne({ _id: id, user: userId }).lean();
}

export const executeCode = asyncHandler(async (req, res) => {
  validateExecutionRequest(req.body);
  const source = req.body.problemSource === "synced" ? "synced" : "manual";
  const problem = await ownedProblem(req.body.problem, source, req.user._id);
  if (!problem) throw new HttpError(404, "Problem not found");
  const mode = req.body.mode === "submit" ? "submit" : "run";
  const submission = await CodeSubmission.create({
    user: req.user._id,
    problem: problem._id,
    problemSource: source,
    problemTitle: problem.title,
    language: req.body.language,
    code: req.body.code,
    customInput: req.body.customInput || "",
    expectedOutput: req.body.expectedOutput || "",
    complexityNotes: req.body.complexityNotes || "",
    mode,
    status: "queued"
  });
  try {
    const result = await executionQueue.add(async () => {
      submission.status = "running";
      await submission.save();
      return executeInDocker(req.body);
    });
    const normalizedActual = result.output.trim().replace(/\r\n/g, "\n");
    const normalizedExpected = submission.expectedOutput.trim().replace(/\r\n/g, "\n");
    if (mode === "submit" && result.status === "completed" && normalizedExpected)
      result.status = normalizedActual === normalizedExpected ? "accepted" : "runtime_error";
    Object.assign(submission, result);
    await submission.save();
    res.status(201).json({ submission, queue: executionQueue.stats() });
  } catch (error) {
    submission.status = "system_error";
    submission.error = error.message;
    await submission.save();
    throw error;
  }
});

export const submissionHistory = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.problem) filter.problem = req.query.problem;
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const submissions = await CodeSubmission.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ submissions });
});

export const getSubmission = asyncHandler(async (req, res) => {
  const submission = await CodeSubmission.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!submission) throw new HttpError(404, "Submission not found");
  res.json({ submission });
});
