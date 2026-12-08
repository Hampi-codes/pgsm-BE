import { Request, Response } from "express";
import PG from "../models/PG.js";
import Room from "../models/Room.js";
import RoomType from "../models/RoomType.js";
import { refreshPGSummary } from "../utils/pgSummary.js";
import cloudinary from "../config/cloudinary.js";
import { expandMapLink } from "../utils/mapLink.js";
import { parseFoodMenu } from "../utils/foodMenu.js";
import { HttpError, sendError } from "../utils/httpError.js";

import { AuthRequest } from "../types/index.js";

interface CloudinaryUploadResult {
  secure_url: string;
}

async function uploadImagesToCloudinary(files: Express.Multer.File[]): Promise<string[]> {
  const urls = await Promise.all(
    files.map(
      (file) =>
        new Promise<string>((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { resource_type: "image" },
            (error: any, result: any) => {
              if (error) {
                console.error("Cloudinary upload error:", error);
                return reject(error);
              }
              resolve(result.secure_url);
            }
          );
          stream.end(file.buffer);
        })
    )
  );
  return urls;
}

// Everything else on a PG is derived or set by the server
const EDITABLE_FIELDS = [
  "name",
  "location",
  "googleMapEmbed",
  "contactPhone",
  "type",
  "description",
  "floors",
  "roomsPerFloor",
  "soldOutOverride",
  "amenities",
];

const pickEditable = (body: Record<string, unknown> = {}) =>
  Object.fromEntries(
    EDITABLE_FIELDS.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]),
  );

export const getAllPGs = async (req: Request, res: Response) => {
  try {
    const { pgTypes, amenities, sortBy, availability } = req.query;

    const mongoFilter: any = { status: "published" };

    if (pgTypes) {
      const typesArray = String(pgTypes)
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (typesArray.length) {
        mongoFilter.type = { $in: typesArray };
      }
    }

    if (amenities) {
      const amenitiesArray = String(amenities)
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean);
      if (amenitiesArray.length) {
        // Each one may belong to the PG or to any of its room types
        mongoFilter.$and = amenitiesArray.map((amenity) => ({
          $or: [{ amenities: amenity }, { roomAmenities: amenity }],
        }));
      }
    }

    if (availability === "available") {
      mongoFilter.soldOut = false;
    } else if (availability === "sold-out") {
      mongoFilter.soldOut = true;
    }

    const mongoSort: any = {};
    if (sortBy === "price-low") {
      mongoSort.startingRent = 1;
    } else if (sortBy === "price-high") {
      mongoSort.startingRent = -1;
    }

    const pgs = await PG.find(mongoFilter).sort(mongoSort);
    // PGs without a rent go last when sorting by price
    if (mongoSort.startingRent) {
      pgs.sort((a, b) => Number(a.startingRent == null) - Number(b.startingRent == null));
    }
    res.json(pgs);
  } catch (err: any) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const getPGById = async (req: Request, res: Response) => {
  try {
    const pg = await PG.findById(req.params.id);
    if (!pg) return res.status(404).json({ message: "PG not found" });
    res.json(pg);
  } catch (err: any) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const createPG = async (req: AuthRequest, res: Response) => {
  try {
    const existing = await PG.findOne({ name: req.body.name, owner: req.user!.id });
    if (existing) {
      return res
        .status(400)
        .json({ message: "PG with this name already exists" });
    }

    let imageUrls: string[] = [];
    const files = req.files as Express.Multer.File[];
    if (files?.length) {
      imageUrls = await uploadImagesToCloudinary(files);
    } else if (req.body.images) {
      imageUrls = Array.isArray(req.body.images)
        ? req.body.images
        : [req.body.images];
    }

    const location = req.body.location && (await expandMapLink(req.body.location));
    const pg = new PG({ ...pickEditable(req.body), owner: req.user!.id, status: "draft", location, images: imageUrls });
    await pg.save();
    await refreshPGSummary(String(pg._id));
    const saved = await PG.findById(pg._id);

    res.status(201).json({
      success: true,
      message: "PG created successfully",
      data: saved,
    });
  } catch (err: any) {
    console.error("Error in createPG:", err);
    res.status(400).json({
      success: false,
      message: "Failed to create PG",
      error: err.message,
    });
  }
};

export const updatePG = async (req: Request, res: Response) => {
  try {
    const existingPG = await PG.findById(req.params.id);
    if (!existingPG) {
      return res.status(404).json({
        success: false,
        message: "PG not found",
      });
    }

    const floors = Number(req.body.floors);
    if (floors && (await Room.exists({ pgId: existingPG._id, floor: { $gte: floors } }))) {
      return res.status(409).json({
        success: false,
        message: "Remove the rooms on the upper floors before reducing the floor count",
      });
    }

    let imageUrls: string[] = [];

    if (req.body.existingImages) {
      const existingImages = Array.isArray(req.body.existingImages)
        ? req.body.existingImages
        : [req.body.existingImages];
      imageUrls.push(...existingImages);
    }

    const files = req.files as Express.Multer.File[];
    if (files && files.length > 0) {
      const newImageUrls = await uploadImagesToCloudinary(files);
      imageUrls.push(...newImageUrls);
    }

    const updateData: Record<string, any> = pickEditable(req.body);
    updateData.images = imageUrls;
    if (updateData.location) {
      updateData.location = await expandMapLink(updateData.location);
    }

    const updated = await PG.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "PG not found",
      });
    }

    await refreshPGSummary(String(updated._id));

    res.status(200).json({
      success: true,
      message: "PG updated successfully",
      data: await PG.findById(updated._id),
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      message: "Failed to update PG",
      error: err.message,
    });
  }
};

// Its own endpoint: updatePG replaces the images with whatever is sent
export const updateFoodMenu = async (req: Request, res: Response) => {
  try {
    const menu = parseFoodMenu(req.body?.foodMenu);
    const pg = await PG.findByIdAndUpdate(
      req.params.id,
      menu ? { $set: { foodMenu: menu } } : { $unset: { foodMenu: 1 } },
      { new: true, runValidators: true },
    );
    if (!pg) throw new HttpError(404, "PG not found");
    res.json(pg);
  } catch (err) {
    sendError(res, err);
  }
};

export const deletePG = async (req: Request, res: Response) => {
  try {
    const pg = await PG.findById(req.params.id);
    if (!pg) {
      return res.status(404).json({
        success: false,
        message: "PG not found",
      });
    }

    await Promise.all([
      Room.deleteMany({ pgId: pg._id }),
      RoomType.deleteMany({ pgId: pg._id }),
    ]);
    await PG.findByIdAndDelete(req.params.id);
    res.status(200).json({
      success: true,
      message: "PG deleted successfully",
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: "Failed to delete PG",
      error: err.message,
    });
  }
};
