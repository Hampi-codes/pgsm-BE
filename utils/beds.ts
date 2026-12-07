import { IBed } from "../models/Room.js";

/**
 * Beds for a room that should now hold `count` of them. Only vacant beds are
 * ever removed; returns null when that is not enough.
 */
export const resizeBeds = (beds: IBed[], count: number): IBed[] | null => {
  const result = [...beds];

  for (let i = result.length - 1; i >= 0 && result.length > count; i--) {
    if (result[i].status === "vacant") result.splice(i, 1);
  }
  if (result.length > count) return null;

  // A, B, C... skipping letters already taken
  for (let code = 65; result.length < count; code++) {
    const label = String.fromCharCode(code);
    if (!result.some((bed) => bed.label === label)) {
      result.push({ label, status: "vacant" });
    }
  }
  return result;
};
