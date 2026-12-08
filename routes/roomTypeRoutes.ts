import { listingAccess } from "../middleware/listingAccess.js";
import express from "express";
import { updateRoomType, deleteRoomType } from "../controllers/roomTypeController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

// Listing and creating room types live under /api/pgs/:pgId
const router = express.Router();

router.put("/:id", verifyToken, listingAccess("roomType", "edit"), updateRoomType);
router.delete("/:id", verifyToken, listingAccess("roomType", "edit"), deleteRoomType);

export default router;
