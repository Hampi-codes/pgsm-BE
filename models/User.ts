import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
  username: string;
  email: string;
  mobile?: string;
  password: string;
  role: string;
}

const userSchema: Schema = new Schema({
  username: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
  },
  mobile: { type: String, trim: true },
  email: { type: String, required: true, unique: true, sparse: true, lowercase: true, trim: true },
  password: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ["owner", "admin"],
    default: "owner",
  },
});

export default mongoose.model<IUser>("User", userSchema);
