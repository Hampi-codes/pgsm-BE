import { ADMIN_EMAIL } from "../config/adminAccount.js";
import { Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AuthRequest } from "../types/index.js";

const validMobile = (mobile: unknown) => mobile === undefined || mobile === "" ||
  (typeof mobile === "string" && /^\+?[\d -]{10,20}$/.test(mobile.trim()) && /^\d{10,13}$/.test(mobile.replace(/\D/g, "")));

export const updateProfile = async (req: AuthRequest, res: Response) => {
  const { username, mobile } = req.body ?? {};
  if (typeof username !== "string" || !username.trim() || username.trim().length > 80 || !validMobile(mobile)) {
    return res.status(400).json({msg: "Enter a display name and a valid mobile number, or leave the number blank."});
  }
  const profile = await User.findByIdAndUpdate(req.user!.id,
    {$set: {username: username.trim(), ...(mobile !== undefined && {mobile: mobile.trim()})}},
    {new: true, runValidators: true}).select("username email mobile");
  if (!profile) return res.sendStatus(404);
  res.json(profile);
};

export const register = async (req: AuthRequest, res: Response) => {
  const { username, password, email, mobile } = req.body ?? {};
  if (typeof username !== "string" || !username.trim() || username.trim().length > 80 ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ msg: "Enter a username, valid email and password of at least 8 characters (maximum 72 bytes)." });
  }
  if (!validMobile(mobile)) return res.status(400).json({msg: "Invalid mobile number"});
  if (email.trim().toLowerCase() === ADMIN_EMAIL) return res.status(409).json({msg: "Email unavailable"});
  try {
    await User.create({ mobile: mobile?.trim(), username: username.trim(), email: email.trim().toLowerCase(), password: await bcrypt.hash(password, 10), role: "owner" });
  } catch (error) {
    if ((error as {code?: number}).code === 11000) return res.status(409).json({ msg: "Email already registered" });
    throw error;
  }
  return login(req, res);
};

export const login = async (req: AuthRequest, res: Response) => {
  const { email, password } = req.body ?? {};
  try {
    if (typeof email !== "string" || typeof password !== "string") return res.status(400).json({msg: "Invalid credentials"});
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.status(401).json({ msg: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ msg: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET as string,
      { expiresIn: "30m" },
    );

    const refreshToken = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" },
    );

    res.status(200).json({ token, refreshToken, username: user.username, email: user.email, mobile: user.mobile, id: user.id, role: user.role });
  } catch (err: any) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

export const refreshToken = async (req: AuthRequest, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({ msg: "No refresh token provided" });
  }

  try {
    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_SECRET as string,
    ) as { id: string; role: string };

    const token = jwt.sign(
      { id: decoded.id, role: decoded.role },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" },
    );

    // Refresh Token Rotation: Issue a new refresh token
    const newRefreshToken = jwt.sign(
      { id: decoded.id, role: decoded.role },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" },
    );

    res.status(200).json({ token, refreshToken: newRefreshToken });
  } catch (err) {
    res.status(403).json({ msg: "Invalid refresh token" });
  }
};

export const updateAdminPassword = async (req: AuthRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user?.id;

  if (!currentPassword || !newPassword) {
    return res
      .status(400)
      .json({ msg: "Both current and new password are required" });
  }

  try {
    const admin = await User.findById(userId);
    if (!admin) return res.status(401).json({ msg: "Invalid credentials" });

    const isMatch = await bcrypt.compare(currentPassword, admin.password);
    if (!isMatch)
      return res.status(401).json({ msg: "Current password is incorrect" });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    admin.password = hashedPassword;
    await admin.save();

    res.status(200).json({ msg: "Password updated successfully" });
  } catch (err: any) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};
