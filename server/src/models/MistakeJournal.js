import mongoose from "mongoose";

export const MISTAKE_TYPES = [
  "Wrong assumption", "Pattern recognition", "Edge case", "Implementation bug",
  "Complexity", "Data structure choice", "Misread problem", "Time management", "Other"
];

const snapshotSchema = new mongoose.Schema({
  mistakeType: String,
  wrongAssumption: String,
  patternMissed: String,
  timeWasted: Number,
  confidenceBefore: Number,
  confidenceAfter: Number,
  recognitionCue: String,
  lessonLearned: String,
  nextRevisionDate: Date,
  changedAt: { type: Date, default: Date.now }
}, { _id: false });

const mistakeJournalSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  problem: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  problemSource: { type: String, enum: ["manual", "synced"], default: "manual" },
  problemTitle: { type: String, required: true, trim: true, maxlength: 160 },
  topics: [{ type: String, trim: true }],
  mistakeType: { type: String, enum: MISTAKE_TYPES, required: true },
  wrongAssumption: { type: String, trim: true, maxlength: 5000, default: "" },
  patternMissed: { type: String, trim: true, maxlength: 5000, default: "" },
  timeWasted: { type: Number, min: 0, max: 1440, default: 0 },
  confidenceBefore: { type: Number, min: 0, max: 100, required: true },
  confidenceAfter: { type: Number, min: 0, max: 100, required: true },
  recognitionCue: { type: String, trim: true, maxlength: 5000, default: "" },
  lessonLearned: { type: String, trim: true, maxlength: 5000, required: true },
  nextRevisionDate: { type: Date, required: true },
  editHistory: { type: [snapshotSchema], default: [] }
}, { timestamps: true });

mistakeJournalSchema.index({ user: 1, problem: 1 }, { unique: true });
mistakeJournalSchema.index({ user: 1, nextRevisionDate: 1 });
mistakeJournalSchema.index({ user: 1, mistakeType: 1, createdAt: -1 });

export default mongoose.model("MistakeJournal", mistakeJournalSchema);
