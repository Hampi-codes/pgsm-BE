import { Response, Request } from "express";
import PG from "../models/PG.js";
import Room from "../models/Room.js";
import RoomType from "../models/RoomType.js";
import { AuthRequest } from "../types/index.js";
import { resizeBeds } from "../utils/beds.js";
import { HttpError, sendError } from "../utils/httpError.js";
import { refreshPGSummary } from "../utils/pgSummary.js";

const findPG = async (id: unknown) => {
  const pg = await PG.findById(id);
  if (!pg) throw new HttpError(404, "PG not found");
  return pg;
};

const findRoom = async (id: unknown) => {
  const room = await Room.findById(id);
  if (!room) throw new HttpError(404, "Room not found");
  return room;
};

// A room type can only be used by rooms of its own PG
const findRoomType = async (id: unknown, pgId: unknown) => {
  const roomType = id ? await RoomType.findOne({ _id: id, pgId }) : null;
  if (!roomType) throw new HttpError(400, "Choose a room type of this PG");
  return roomType;
};

const checkFloor = (floor: unknown, floors: number) => {
  const value = Number(floor);
  if (!Number.isInteger(value) || value < 0 || value >= floors) {
    throw new HttpError(400, `Floor must be between 0 and ${floors - 1}`);
  }
  return value;
};

export const getRoomsByPG = async (req: AuthRequest, res: Response) => {
  try {
    const rooms = await Room.find({
      pgId: req.params.pgId,
      roomTypeId: { $exists: true },
    })
      // Visitors never receive tenant names
      .select(res.locals.manager ? "" : "-beds.tenantName")
      .lean();

    rooms.sort(
      (a, b) =>
        a.floor - b.floor ||
        a.roomNo.localeCompare(b.roomNo, undefined, { numeric: true }),
    );
    res.json(rooms);
  } catch (err) {
    sendError(res, err);
  }
};

export const createRoom = async (req: Request, res: Response) => {
  try {
    const pg = await findPG(req.params.pgId);
    const { roomNo, floor, roomTypeId } = req.body ?? {};
    const roomType = await findRoomType(roomTypeId, pg._id);

    const room = await Room.create({
      pgId: pg._id,
      roomTypeId: roomType._id,
      roomNo,
      floor: checkFloor(floor, pg.floors),
      beds: resizeBeds([], roomType.bedsPerRoom)!,
    });
    await refreshPGSummary(room.pgId);
    res.status(201).json(room);
  } catch (err) {
    sendError(res, err);
  }
};

// Creates `roomsPerFloor` rooms on every floor: G01, G02..., 101, 201...
export const generateRooms = async (req: Request, res: Response) => {
  try {
    const pg = await findPG(req.params.pgId);
    const perFloor = Number(req.body?.roomsPerFloor);
    if (!Number.isInteger(perFloor) || perFloor < 1 || perFloor > 30) {
      throw new HttpError(400, "Rooms per floor must be between 1 and 30");
    }
    const roomType = await findRoomType(req.body?.roomTypeId, pg._id);

    const existing = new Set(
      (await Room.find({ pgId: pg._id }).select("roomNo").lean()).map(
        (room) => room.roomNo,
      ),
    );
    const rooms = [];
    for (let floor = 0; floor < pg.floors; floor++) {
      for (let n = 1; n <= perFloor; n++) {
        const roomNo = `${floor || "G"}${String(n).padStart(2, "0")}`;
        if (existing.has(roomNo)) continue;
        rooms.push({
          pgId: pg._id,
          roomTypeId: roomType._id,
          floor,
          roomNo,
          beds: resizeBeds([], roomType.bedsPerRoom)!,
        });
      }
    }

    await Room.insertMany(rooms);
    await PG.updateOne({ _id: pg._id }, { roomsPerFloor: perFloor });
    await refreshPGSummary(String(pg._id));
    res.status(201).json({ message: `${rooms.length} room(s) created`, created: rooms.length });
  } catch (err) {
    sendError(res, err);
  }
};

export const updateRoom = async (req: Request, res: Response) => {
  try {
    const room = await findRoom(req.params.id);
    const { roomNo, floor, roomTypeId, rentOverride } = req.body ?? {};

    if (roomNo !== undefined) room.roomNo = roomNo;
    if (floor !== undefined) {
      room.floor = checkFloor(floor, (await findPG(room.pgId)).floors);
    }
    // null clears the override
    if (rentOverride !== undefined) room.set("rentOverride", rentOverride ?? undefined);
    if (roomTypeId !== undefined && String(roomTypeId) !== String(room.roomTypeId)) {
      const roomType = await findRoomType(roomTypeId, room.pgId);
      const beds = resizeBeds(room.beds.toObject(), roomType.bedsPerRoom);
      if (!beds) throw new HttpError(409, "Too many beds are in use for that room type");
      room.roomTypeId = roomType._id as typeof room.roomTypeId;
      room.set("beds", beds);
    }

    await room.save();
    await refreshPGSummary(room.pgId);
    res.json(room);
  } catch (err) {
    sendError(res, err);
  }
};

export const updateBed = async (req: Request, res: Response) => {
  try {
    const room = await findRoom(req.params.id);
    const bed = room.beds.id(String(req.params.bedId));
    if (!bed) throw new HttpError(404, "Bed not found");

    const { status, tenantName, expectedVacancyDate, rentOverride } = req.body ?? {};
    if (status !== undefined) bed.status = status;
    if (tenantName !== undefined) bed.tenantName = tenantName || undefined;
    if (expectedVacancyDate !== undefined) {
      bed.expectedVacancyDate = expectedVacancyDate || undefined;
    }
    if (rentOverride !== undefined) bed.rentOverride = rentOverride ?? undefined;

    // A free bed has no tenant, and only a leaving one has a date
    if (bed.status === "vacant") bed.tenantName = undefined;
    if (bed.status !== "to-be-vacant") bed.expectedVacancyDate = undefined;

    await room.save();
    await refreshPGSummary(room.pgId);
    res.json(room);
  } catch (err) {
    sendError(res, err);
  }
};

export const deleteRoom = async (req: Request, res: Response) => {
  try {
    const room = await findRoom(req.params.id);
    await room.deleteOne();
    await refreshPGSummary(room.pgId);
    res.json({ message: "Room deleted successfully" });
  } catch (err) {
    sendError(res, err);
  }
};
