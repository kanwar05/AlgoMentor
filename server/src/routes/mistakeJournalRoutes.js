import { Router } from "express";
import { createJournalEntry, deleteJournalEntry, getJournalAnalytics, listJournalEntries, updateJournalEntry } from "../controllers/mistakeJournalController.js";
import { protect } from "../middleware/auth.js";
const router = Router();
router.use(protect);
router.get("/analytics", getJournalAnalytics);
router.route("/").get(listJournalEntries).post(createJournalEntry);
router.route("/:id").put(updateJournalEntry).delete(deleteJournalEntry);
export default router;
