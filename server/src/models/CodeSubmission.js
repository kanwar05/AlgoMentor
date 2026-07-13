import mongoose from "mongoose";

export const CODE_LANGUAGES = ["javascript", "python", "cpp", "java"];
export const EXECUTION_STATUSES = [
  "queued",
  "running",
  "accepted",
  "completed",
  "runtime_error",
  "compilation_error",
  "time_limit_exceeded",
  "system_error"
];

const codeSubmissionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    problem: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    problemSource: { type: String, enum: ["manual", "synced"], default: "manual" },
    problemTitle: { type: String, required: true, trim: true },
    language: { type: String, enum: CODE_LANGUAGES, required: true },
    code: { type: String, required: true, maxlength: 50000 },
    customInput: { type: String, maxlength: 10000, default: "" },
    expectedOutput: { type: String, maxlength: 10000, default: "" },
    output: { type: String, maxlength: 20000, default: "" },
    error: { type: String, maxlength: 20000, default: "" },
    status: { type: String, enum: EXECUTION_STATUSES, default: "queued", index: true },
    executionTimeMs: { type: Number, min: 0, default: 0 },
    memoryKb: { type: Number, min: 0, default: 0 },
    mode: { type: String, enum: ["run", "submit"], default: "run" },
    complexityNotes: { type: String, maxlength: 5000, default: "" }
  },
  { timestamps: true }
);

codeSubmissionSchema.index({ user: 1, problem: 1, createdAt: -1 });
export default mongoose.model("CodeSubmission", codeSubmissionSchema);
