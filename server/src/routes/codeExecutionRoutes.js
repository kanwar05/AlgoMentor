import { Router } from "express";
import rateLimit from "express-rate-limit";
import { executeCode, getSubmission, submissionHistory } from "../controllers/codeExecutionController.js";
import { protect } from "../middleware/auth.js";
const router = Router();
const executionLimiter = rateLimit({
  windowMs: 60_000,
  limit: Number(process.env.EXECUTION_RATE_LIMIT) || 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Execution rate limit exceeded. Try again shortly." }
});
router.use(protect);
router.get("/submissions", submissionHistory);
router.get("/submissions/:id", getSubmission);
router.post("/execute", executionLimiter, executeCode);
export default router;
