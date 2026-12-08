import { listingAccess } from "../middleware/listingAccess.js";
import express from "express";
import { updateRoom, updateBed, deleteRoom } from "../controllers/roomController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

// Listing and creating rooms live under /api/pgs/:pgId
const router = express.Router();

router.put("/:id", verifyToken, listingAccess("room", "edit"), updateRoom);
router.put("/:id/beds/:bedId", verifyToken, listingAccess("room", "edit"), updateBed);
router.delete("/:id", verifyToken, listingAccess("room", "edit"), deleteRoom);

export default router;
