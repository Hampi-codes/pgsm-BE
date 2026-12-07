import { Types } from "mongoose";
import PG from "../models/PG.js";
import Room from "../models/Room.js";
import RoomType from "../models/RoomType.js";

/**
 * Recalculates the PG fields derived from its rooms and room types. Call after
 * changing either, or the PG's manual sold-out override.
 */
export const refreshPGSummary = async (pgId: Types.ObjectId | string) => {
  const [pg, types, rooms] = await Promise.all([
    PG.findById(pgId).lean(),
    RoomType.find({ pgId }).lean(),
    // Rooms saved before room types existed have none and are ignored
    Room.find({ pgId, roomTypeId: { $exists: true } }).lean(),
  ]);
  if (!pg) return;

  const typeRent = new Map(types.map((t) => [String(t._id), t.rentPerBed]));
  const beds = rooms.flatMap((room) =>
    (room.beds ?? []).map((bed) => ({
      status: bed.status,
      rent:
        bed.rentOverride ??
        room.rentOverride ??
        typeRent.get(String(room.roomTypeId)),
    })),
  );

  const bedRents = beds.map((bed) => bed.rent).filter((rent) => rent != null);
  const rents = bedRents.length ? bedRents : types.map((t) => t.rentPerBed);
  const full = beds.length > 0 && beds.every((bed) => bed.status !== "vacant");

  // A PG from before the override keeps its manual status until it has beds
  const keepManual =
    pg.soldOutOverride === undefined && beds.length === 0 && pg.soldOut;

  const set: Record<string, unknown> = {
    soldOut: Boolean(pg.soldOutOverride) || full || keepManual,
    roomAmenities: [...new Set(types.flatMap((t) => t.amenities))],
  };
  // With no room types there is nothing to calculate from, so the PG keeps
  // the rent it already has
  if (rents.length) set.startingRent = Math.min(...rents);

  await PG.updateOne({ _id: pgId }, { $set: set });
};
