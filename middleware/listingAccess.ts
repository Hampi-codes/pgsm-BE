import { Response, NextFunction } from "express";
import { isObjectIdOrHexString } from "mongoose";
import { AuthRequest } from "../types/index.js";
import PG from "../models/PG.js";
import Room from "../models/Room.js";
import RoomType from "../models/RoomType.js";

export const listingAccess = (resource: "pg" | "room" | "roomType", mode: "read" | "edit") =>
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    const id = req.params.pgId ?? req.params.id;
    if (!isObjectIdOrHexString(id)) return res.sendStatus(404);
    let pgId = id;
    if (resource !== "pg") {
      const child = resource === "room" ? await Room.findById(id).select("pgId") : await RoomType.findById(id).select("pgId");
      if (!child) return res.sendStatus(404);
      pgId = String(child.pgId);
    }
    const pg = await PG.findById(pgId).select("owner status");
    if (!pg) return res.sendStatus(404);
    const manager = req.user?.role === "admin" || String(pg.owner) === req.user?.id;
    if (!manager && (mode === "edit" || pg.status !== "published")) return res.sendStatus(404);
    if (mode === "edit" && pg.status === "pending") {
      return res.status(409).json({message: "Withdraw the submission before editing."});
    }
    res.locals.manager = manager;
    next();
  };
