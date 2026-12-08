import express from "express";
import { PG_AMENITIES, ROOM_AMENITIES } from "../config/amenities.js";

import PG from "../models/PG.js";
import { verifyToken } from "../middleware/authMiddleware.js";
import { AuthRequest } from "../types/index.js";

const router = express.Router();

router.get("/mine", verifyToken, async (req: AuthRequest, res) => {
  const names = await PG.distinct("amenities", {owner: req.user!.id});
  const known = new Set(PG_AMENITIES.map(item => item.key.toLowerCase()));
  const custom = names.sort().filter(name => {
    const key = name.toLowerCase();
    if (known.has(key)) return false;
    known.add(key);
    return true;
  });
  res.set("Cache-Control", "private, no-store").json(custom);
});

router.get("/pg", (req, res) => {
  res.json(PG_AMENITIES);
});
router.get("/room-type", (req, res) => {
  res.json(ROOM_AMENITIES);
});

export default router;
