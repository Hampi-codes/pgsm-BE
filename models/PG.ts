import mongoose, { Schema, Document } from "mongoose";
import { PG_AMENITIES, inCatalog } from "../config/amenities.js";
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
  name: string;
  location: string;
  googleMapEmbed?: string;
  contactPhone?: string;
  type: "Boys" | "Girls" | "Co-ed";
  description: string;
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
  description: { type: String, required: true },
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
  amenities: { type: [String], validate: inCatalog(PG_AMENITIES) },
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