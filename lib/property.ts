// The fields a listing page needs
export type FullProperty = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  address: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
  description: string;
  amenities: string[];
  lat?: number | null;
  lng?: number | null;
};

export const PROPERTY_FIELDS =
  "id, name, property_type, town, address, normal_price, max_guests, photos, description, amenities, lat, lng";
