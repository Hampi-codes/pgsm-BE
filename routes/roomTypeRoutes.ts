import express from "express";
import { updateRoomType, deleteRoomType } from "../controllers/roomTypeController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

// Listing and creating room types live under /api/pgs/:pgId
const router = express.Router();

router.put("/:id", verifyToken, updateRoomType);
router.delete("/:id", verifyToken, deleteRoomType);

export default router;
