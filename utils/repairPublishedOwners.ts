import { Types } from "mongoose";
import PG from "../models/PG.js";
import User from "../models/User.js";
import { ADMIN_EMAIL } from "../config/adminAccount.js";

export async function repairPublishedOwners() {
  const scope = { $or: [{status: "published"}, {status: {$exists: false}, owner: {$exists: false}}] };
  const candidates = await PG.aggregate([
    {$match: scope},
    {$set: {ownerId: {$convert: {input: "$owner", to: "objectId", onError: null, onNull: null}}}},
    {$lookup: {from: User.collection.name, localField: "ownerId", foreignField: "_id", as: "account"}},
    {$match: {"account.0": {$exists: false}}},
    {$project: {_id: 1, owner: 1, status: 1}},
  ]);
  if (!candidates.length) return 0;
  const admins = await User.find({role: "admin"}).select("email").lean();
  const admin = admins.find(user => user.email === ADMIN_EMAIL) ?? (admins.length === 1 ? admins[0] : undefined);
  if (!admin) throw new Error("Cannot identify the super admin for published PG ownership.");
  const result = await PG.collection.bulkWrite(candidates.map(pg => ({
    updateOne: {
      filter: {_id: pg._id as Types.ObjectId, owner: pg.owner ?? null, status: pg.status ?? {$exists: false}},
      update: {$set: {owner: admin._id, status: "published"}},
    },
  })));
  return result.modifiedCount;
}
