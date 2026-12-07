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

const upload = multer({ storage: multer.memoryStorage() });

const router = express.Router();

//Public routes
router.get("/", getAllPGs);
router.get("/:id", getPGById);

//Private routes
router.post("/", verifyToken, upload.array("images", 10), createPG);
router.put("/:id", verifyToken, upload.array("newImages", 10), updatePG);
router.delete("/:id", verifyToken, deletePG);
router.put("/:id/menu", verifyToken, updateFoodMenu);

router.get("/:pgId/room-types", getRoomTypes);
router.post("/:pgId/room-types", verifyToken, createRoomType);
router.get("/:pgId/rooms", optionalAuth, getRoomsByPG);
router.post("/:pgId/rooms", verifyToken, createRoom);
router.post("/:pgId/rooms/generate", verifyToken, generateRooms);

export default router;
