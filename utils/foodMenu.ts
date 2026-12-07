import { HttpError } from "./httpError.js";

export const MENU_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export const MEAL_MAX_LENGTH = 200;

type Menu = Record<string, Record<string, string>>;

// Keeps only known days and meals with text. Returns null for an empty menu.
export const parseFoodMenu = (input: unknown): Menu | null => {
  if (!input || typeof input !== "object") {
    throw new HttpError(400, "Send the food menu");
  }

  const menu: Menu = {};
  for (const day of MENU_DAYS) {
    for (const meal of MEALS) {
      const value = (input as any)[day]?.[meal];
      if (value === undefined || value === null) continue;
      if (typeof value !== "string" || value.trim().length > MEAL_MAX_LENGTH) {
        throw new HttpError(400, `Each meal can have up to ${MEAL_MAX_LENGTH} characters`);
      }
      if (value.trim()) (menu[day] ??= {})[meal] = value.trim();
    }
  }
  return Object.keys(menu).length ? menu : null;
};
