// The amenity catalogs. The key is what gets stored on a PG or room type.
export interface Amenity {
  key: string;
  label: string;
  icon: string;
}

const amenity = (key: string, icon: string): Amenity => ({ key, label: key, icon });

export const PG_AMENITIES: Amenity[] = [
  amenity("Wi-Fi", "wifi"),
  amenity("Food", "food"),
  amenity("Home-cooked food", "food"),
  amenity("Laundry", "laundry"),
  amenity("CCTV", "camera"),
  amenity("Security", "lock"),
  amenity("Power Backup", "power"),
  amenity("Gym", "gym"),
  amenity("Parking", "parking"),
  amenity("Refrigerator", "fridge"),
  amenity("Housekeeping", "housekeeping"),
  amenity("Water Purifier", "water"),
  amenity("Intercom", "phone"),
];

export const ROOM_AMENITIES: Amenity[] = [
  amenity("AC", "power"),
  amenity("Heater", "heat"),
  amenity("TV", "tv"),
  amenity("Study Table", "table"),
  amenity("Balcony", "balcony"),
  amenity("Attached Bathroom", "bathroom"),
  amenity("Geyser", "heat"),
  amenity("Wardrobe", "wardrobe"),
];

// Mongoose validator limiting an array to the keys of one catalog
export const inCatalog = (catalog: Amenity[]) => ({
  validator: (values: string[]) =>
    values.every((value) => catalog.some((item) => item.key === value)),
  message: "Unknown amenity",
});
