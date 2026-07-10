import { Router } from "express";
import { completeTodayItem, getTodayQueue, skipTodayItem } from "../controllers/todayController.js";
import { protect } from "../middleware/auth.js";

const router = Router();
router.use(protect);
router.get("/", getTodayQueue);
router.post("/complete", completeTodayItem);
router.post("/skip", skipTodayItem);
export default router;
