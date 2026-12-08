import { ADMIN_EMAIL } from "../config/adminAccount.js";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import connectDB from "../config/db.js";

dotenv.config();
await connectDB();

const seedAdmin = async (): Promise<void> => {
  try {
    const existing = await User.findOne({ role: "admin" });
    if (existing) {
      if (!existing.email) { existing.email = ADMIN_EMAIL; await existing.save(); }
      console.log("Admin already exists");
      process.exit();
    }

    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) throw new Error("Set ADMIN_PASSWORD before creating the admin account");
    const hashedPassword = await bcrypt.hash(password, 10);

    const admin = new User({
      username: "admin",
      email: ADMIN_EMAIL,
      password: hashedPassword,
      role: "admin",
    });

    await admin.save();
    console.log("✅ Admin created successfully");
    process.exit();
  } catch (error: any) {
    console.error("❌ Error seeding admin:", error.message);
    process.exit(1);
  }
};

seedAdmin();
