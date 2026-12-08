import { Response } from "express";
import { AuthRequest } from "../types/index.js";
import User from "../models/User.js";
import PG from "../models/PG.js";

export async function workspace(req: AuthRequest, res: Response) {
  const filter = req.user!.role === "admin" ? {} : { owner: req.user!.id };
  const listings = await PG.find(filter).select("+submissionRemark").sort({ createdAt: -1 }).lean();
  if (req.user!.role !== "admin") return res.json(listings);

  const ownerIds = listings.filter(pg => pg.status === "published").map(pg => pg.owner);
  const owners = await User.find({ _id: { $in: ownerIds } }).select("username").lean();
  const labels = new Map(owners.map(owner => [String(owner._id), owner.username]));
  res.json(listings.map(pg => pg.status === "published"
    ? { ...pg, ownerLabel: labels.get(String(pg.owner)) ?? "Unknown owner" }
    : pg));
}

export async function review(req: AuthRequest, res: Response) {
  const action = req.body?.action;
  const admin = req.user!.role === "admin";
  if (!["submit", "withdraw", "approve", "return"].includes(action)) return res.sendStatus(400);
  if ((action === "approve" || action === "return") && !admin) return res.sendStatus(403);
  const note = req.body.reason;
  if (action === "return" && (typeof note !== "string" || !note.trim() || note.length > 1000)) {
    return res.status(400).json({message: "Give a reason of up to 1000 characters."});
  }
  const remark = req.body.remark;
  if (action === "submit" && remark !== undefined && (typeof remark !== "string" || remark.length > 500)) {
    return res.status(400).json({message: "The submission remark must be text of up to 500 characters."});
  }
  const from = action === "submit" ? "draft" : "pending";
  const status = action === "submit" ? "pending" : action === "approve" ? "published" : "draft";
  const set: Record<string, string> = { status };
  const unset: Record<string, number> = {};
  if (action === "submit" && remark?.trim()) set.submissionRemark = remark.trim();
  else unset.submissionRemark = 1;
  if (action === "return") set.reviewNote = note.trim();
  else unset.reviewNote = 1;
  const pg = await PG.findOneAndUpdate(
    { _id: req.params.id, status: from, ...(admin ? {} : { owner: req.user!.id }) },
    {$set: set, $unset: unset},
    {new: true},
  );
  if (!pg) return res.status(409).json({message: "Listing unavailable or its review status changed."});
  res.json(pg);
}
