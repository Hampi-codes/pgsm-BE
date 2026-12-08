import { workspace, review } from "../controllers/listingReview.js";
import { listingAccess } from "../middleware/listingAccess.js";
import express from "express";
import {
  getAllPGs,
  getPGById,
  createPG,
  updatePG,
  deletePG,
  updateFoodMenu,
} from "../controllers/pgController.js";
import { verifyToken, optionalAuth } from "../middleware/authMiddleware.js";
import { getRoomTypes, createRoomType } from "../controllers/roomTypeController.js";
import { getRoomsByPG, createRoom, generateRooms } from "../controllers/roomController.js";
import multer from "multer";

const upload = multer({ storage: multer.memoryStorage(), limits: {fileSize: 10 * 1024 * 1024, files: 10} });

const router = express.Router();

//Public routes
router.get("/", getAllPGs);
router.get("/workspace", verifyToken, workspace);
router.post("/:id/review", verifyToken, review);
router.get("/:id", optionalAuth, listingAccess("pg", "read"), getPGById);

//Private routes
router.post("/", verifyToken, upload.array("images", 10), createPG);
router.put("/:id", verifyToken, listingAccess("pg", "edit"), upload.array("newImages", 10), updatePG);
router.delete("/:id", verifyToken, listingAccess("pg", "edit"), deletePG);
router.put("/:id/menu", verifyToken, listingAccess("pg", "edit"), updateFoodMenu);

router.get("/:pgId/room-types", optionalAuth, listingAccess("pg", "read"), getRoomTypes);
router.post("/:pgId/room-types", verifyToken, listingAccess("pg", "edit"), createRoomType);
router.get("/:pgId/rooms", optionalAuth, listingAccess("pg", "read"), getRoomsByPG);
router.post("/:pgId/rooms", verifyToken, listingAccess("pg", "edit"), createRoom);
router.post("/:pgId/rooms/generate", verifyToken, listingAccess("pg", "edit"), generateRooms);

export default router;
