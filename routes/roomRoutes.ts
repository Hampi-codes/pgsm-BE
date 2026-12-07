import express from "express";
import { updateRoom, updateBed, deleteRoom } from "../controllers/roomController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

// Listing and creating rooms live under /api/pgs/:pgId
const router = express.Router();

router.put("/:id", verifyToken, updateRoom);
router.put("/:id/beds/:bedId", verifyToken, updateBed);
router.delete("/:id", verifyToken, deleteRoom);

export default router;
