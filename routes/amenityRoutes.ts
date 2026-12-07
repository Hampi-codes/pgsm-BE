import express from "express";
import { PG_AMENITIES, ROOM_AMENITIES } from "../config/amenities.js";

const router = express.Router();

router.get("/pg", (req, res) => {
  res.json(PG_AMENITIES);
});
router.get("/room-type", (req, res) => {
  res.json(ROOM_AMENITIES);
});

export default router;
