import mongoose, { Schema, Document, Types } from "mongoose";
import { ROOM_AMENITIES, inCatalog } from "../config/amenities.js";

export interface IRoomType extends Document {
  pgId: Types.ObjectId;
  name: string;
  bedsPerRoom: number;
  rentPerBed: number;
  amenities: string[];
}

const roomTypeSchema = new Schema<IRoomType>({
  pgId: { type: Schema.Types.ObjectId, ref: "PG", required: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  bedsPerRoom: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
    validate: { validator: Number.isInteger, message: "Beds must be a whole number" },
  },
  rentPerBed: { type: Number, required: true, min: 1 },
  amenities: { type: [String], validate: inCatalog(ROOM_AMENITIES) },
});

roomTypeSchema.index({ pgId: 1, name: 1 }, { unique: true });

const RoomType = mongoose.model<IRoomType>("RoomType", roomTypeSchema);
export default RoomType;
