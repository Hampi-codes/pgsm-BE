import mongoose, { Schema, Document } from "mongoose";
import { PG_AMENITIES } from "../config/amenities.js";
import { MENU_DAYS, MEALS, MEAL_MAX_LENGTH } from "../utils/foodMenu.js";

const mealsSchema = new Schema(
  Object.fromEntries(
    MEALS.map((meal) => [meal, { type: String, maxlength: MEAL_MAX_LENGTH }]),
  ),
  { _id: false },
);

const foodMenuSchema = new Schema(
  Object.fromEntries(MENU_DAYS.map((day) => [day, mealsSchema])),
  { _id: false },
);

export interface IPG extends Document {
  owner: mongoose.Types.ObjectId;
  status: "draft" | "pending" | "published";
  reviewNote?: string;
  submissionRemark?: string;
  name: string;
  location: string;
  googleMapEmbed?: string;
  contactPhone?: string;
  type: "Boys" | "Girls" | "Co-ed";
  description?: string;
  floors: number;
  roomsPerFloor?: number;
  startingRent?: number;
  amenities: string[];
  images: string[];
  soldOut: boolean;
  soldOutOverride?: boolean;
  roomAmenities: string[];
  foodMenu?: Record<string, Record<string, string>>;
  createdAt: Date;
}

const pgSchema: Schema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true, index: true },
  status: { type: String, enum: ["draft", "pending", "published"], default: "draft", index: true },
  reviewNote: String,
  submissionRemark: { type: String, maxlength: 500, select: false },
  name: { type: String, required: true },
  location: { type: String, required: true },
  // URL from Google Maps' "Embed a map". It is framed on the PG page, so
  // nothing but that address is accepted.
  googleMapEmbed: {
    type: String,
    match: [
      /^https:\/\/www\.google\.com\/maps\/embed\?pb=[^\s"'<>]+$/,
      "Invalid Google Maps embed link",
    ],
  },
  contactPhone: { type: String, maxlength: 20 },
  type: { type: String, enum: ["Boys", "Girls", "Co-ed"], required: true },
  description: { type: String },
  // Total levels, ground floor included
  floors: {
    type: Number,
    required: true,
    min: 1,
    max: 99,
    validate: { validator: Number.isInteger, message: "Floors must be a whole number" },
  },
  roomsPerFloor: { type: Number, min: 1, max: 30 },
  startingRent: { type: Number },
  amenities: {
    type: [{ type: String, trim: true, minlength: 1 }],
    set: (input: unknown) => {
      const values = Array.isArray(input) ? input : [input];
      const names = new Map<string, string>();
      for (const value of values) {
        if (typeof value !== "string") throw new Error("Enter an amenity name");
        const name = value.trim();
        if (!name) throw new Error("Enter an amenity name");
        const key = name.toLowerCase();
        const builtin = PG_AMENITIES.find(item => item.key.toLowerCase() === key);
        if (!names.has(key)) names.set(key, builtin?.key ?? name);
      }
      return [...names.values()];
    },
  },
  images: [String],
  // startingRent, soldOut and roomAmenities are set by utils/pgSummary.ts
  soldOut: { type: Boolean, default: false },
  soldOutOverride: { type: Boolean },
  roomAmenities: [String],
  // Saved only through PUT /api/pgs/:id/menu
  foodMenu: foodMenuSchema,
  createdAt: { type: Date, default: Date.now },
});

const PG = mongoose.model<IPG>("PG", pgSchema);
export default PG;