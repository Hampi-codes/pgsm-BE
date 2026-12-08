import express from "express";
import {
  login,
  register,
  updateProfile,
  updateAdminPassword,
  refreshToken
} from "../controllers/authController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

router.patch("/profile", verifyToken, updateProfile);
router.post("/signup", register);
router.post("/login", login);

router.post("/refresh-token", refreshToken);

router.post("/update-password", verifyToken, updateAdminPassword);

export default router;
