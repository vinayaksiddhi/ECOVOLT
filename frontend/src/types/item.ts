export type ItemCondition = 'WORKING' | 'PARTIALLY_WORKING' | 'NON_WORKING' | 'DAMAGED';

export interface EwasteItem {
  id: string;
  userId: string;
  categoryId: string;
  itemName: string;
  quantity: number;
  description: string;
  condition: ItemCondition;
  imagePath: string | null;
  imageUrl: string | null;
  approxAddress: string;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
    isBatteryCategory: boolean;
  };
  requestCount: number;
}

export interface CreateItemPayload {
  categoryId: string;
  itemName: string;
  quantity: number;
  description: string;
  condition: ItemCondition;
  imagePath?: string | null;
  approxAddress: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface PaginatedItemsResponse {
  items: EwasteItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UploadItemImageResponse {
  imagePath: string;
  imageUrl: string;
  expiresIn: number;
  mimeType: string;
  sizeBytes: number;
}
