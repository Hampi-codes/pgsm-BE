import mongoose, { Schema, Document, Types } from "mongoose";

export const BED_STATUSES = ["vacant", "occupied", "to-be-vacant"] as const;

export interface IBed {
  _id?: Types.ObjectId;
  label: string;
  status: (typeof BED_STATUSES)[number];
  tenantName?: string;
  expectedVacancyDate?: Date;
  rentOverride?: number;
}

export interface IRoom extends Document {
  pgId: Types.ObjectId;
  roomTypeId: Types.ObjectId;
  floor: number; // 0 is the ground floor
  roomNo: string;
  rentOverride?: number;
  beds: Types.DocumentArray<IBed>;
}

const bedSchema = new Schema<IBed>({
  label: { type: String, required: true },
  status: { type: String, enum: BED_STATUSES, default: "vacant" },
  tenantName: { type: String, trim: true, maxlength: 100 },
  expectedVacancyDate: { type: Date },
  rentOverride: { type: Number, min: 1 },
});

const roomSchema = new Schema<IRoom>({
  pgId: { type: Schema.Types.ObjectId, ref: "PG", required: true },
  roomTypeId: { type: Schema.Types.ObjectId, ref: "RoomType", required: true },
  floor: { type: Number, required: true, min: 0 },
  roomNo: { type: String, required: true, trim: true, maxlength: 10 },
  rentOverride: { type: Number, min: 1 },
  beds: [bedSchema],
});

roomSchema.index({ pgId: 1, roomNo: 1 }, { unique: true });

const Room = mongoose.model<IRoom>("Room", roomSchema);
export default Room;
