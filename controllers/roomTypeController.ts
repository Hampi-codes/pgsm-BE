import { Request, Response } from "express";
import PG from "../models/PG.js";
import Room from "../models/Room.js";
import RoomType from "../models/RoomType.js";
import { resizeBeds } from "../utils/beds.js";
import { HttpError, sendError } from "../utils/httpError.js";
import { refreshPGSummary } from "../utils/pgSummary.js";

const FIELDS = ["name", "bedsPerRoom", "rentPerBed", "amenities"] as const;

const pickFields = (body: Record<string, unknown> = {}) =>
  Object.fromEntries(
    FIELDS.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]),
  );

export const getRoomTypes = async (req: Request, res: Response) => {
  try {
    res.json(await RoomType.find({ pgId: req.params.pgId }).sort({ name: 1 }));
  } catch (err) {
    sendError(res, err);
  }
};

export const createRoomType = async (req: Request, res: Response) => {
  try {
    const pgId = String(req.params.pgId);
    if (!(await PG.exists({ _id: pgId }))) throw new HttpError(404, "PG not found");

    const roomType = await RoomType.create({ ...pickFields(req.body), pgId });
    await refreshPGSummary(pgId);
    res.status(201).json(roomType);
  } catch (err) {
    sendError(res, err);
  }
};

export const updateRoomType = async (req: Request, res: Response) => {
  try {
    const roomType = await RoomType.findById(req.params.id);
    if (!roomType) throw new HttpError(404, "Room type not found");

    const previousBeds = roomType.bedsPerRoom;
    roomType.set(pickFields(req.body));
    await roomType.validate();

    // Work out every room's beds before saving anything
    let rooms: InstanceType<typeof Room>[] = [];
    if (roomType.bedsPerRoom !== previousBeds) {
      rooms = await Room.find({ roomTypeId: roomType._id });
      for (const room of rooms) {
        const beds = resizeBeds(room.beds.toObject(), roomType.bedsPerRoom);
        if (!beds) {
          throw new HttpError(409, `Room ${room.roomNo} has too many beds in use`);
        }
        room.set("beds", beds);
      }
    }

    await roomType.save();
    await Promise.all(rooms.map((room) => room.save()));
    await refreshPGSummary(roomType.pgId);
    res.json(roomType);
  } catch (err) {
    sendError(res, err);
  }
};

export const deleteRoomType = async (req: Request, res: Response) => {
  try {
    const roomType = await RoomType.findById(req.params.id);
    if (!roomType) throw new HttpError(404, "Room type not found");

    const inUse = await Room.countDocuments({ roomTypeId: roomType._id });
    if (inUse) {
      throw new HttpError(409, `${inUse} room(s) use this type. Change them first.`);
    }

    await roomType.deleteOne();
    await refreshPGSummary(roomType.pgId);
    res.json({ message: "Room type deleted" });
  } catch (err) {
    sendError(res, err);
  }
};
