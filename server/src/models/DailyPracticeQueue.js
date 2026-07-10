import mongoose from "mongoose";

const queueItemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["revision", "weak_topic", "stretch", "mock_interview"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 300, default: "" },
    problemId: { type: String, trim: true, default: "" },
    revisionTaskId: { type: mongoose.Schema.Types.ObjectId, default: null },
    platform: { type: String, trim: true, default: "" },
    difficulty: { type: String, enum: ["Easy", "Medium", "Hard", "Mixed"], default: "Medium" },
    topics: [{ type: String, trim: true }],
    companies: [{ type: String, trim: true }],
    link: { type: String, trim: true, default: "" },
    reason: { type: String, trim: true, maxlength: 300, default: "" },
    estimatedMinutes: { type: Number, min: 1, max: 240, required: true },
    status: { type: String, enum: ["pending", "completed", "skipped"], default: "pending" },
    completedAt: { type: Date, default: null },
    skippedAt: { type: Date, default: null },
    timeSpentMinutes: { type: Number, min: 0, max: 1440, default: null }
  },
  { _id: true }
);

const dailyPracticeQueueSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: ["pending", "in_progress", "completed"], default: "pending" },
    items: { type: [queueItemSchema], default: [] },
    completion: { type: Number, min: 0, max: 100, default: 0 },
    estimatedMinutes: { type: Number, min: 0, default: 0 },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

dailyPracticeQueueSchema.index({ userId: 1, date: 1 }, { unique: true });
dailyPracticeQueueSchema.index({ userId: 1, date: -1, completion: 1 });

export default mongoose.model("DailyPracticeQueue", dailyPracticeQueueSchema);
