export interface EwasteCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  isBatteryCategory: boolean;
  handlingInstructions: string;
  preparationSteps: string;
  disposalRoute: string;
  specialPrecautions: string;
  isActive: boolean;
  sortOrder: number;
  verifiedPartnerCount: number;
}
