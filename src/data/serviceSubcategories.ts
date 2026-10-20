import { getRootCategoryKey } from '../utils/categoryHierarchy';

export interface ServiceSubcategory {
  id: string;
  title: string;
  section?: string;
}

// Shared service catalog used for captain selections and customer filters.
import { SERVICE_SUBCATEGORIES as services } from '../../server/src/data/serviceSubcategories.js';

export const SERVICE_SUBCATEGORIES: Record<string, ServiceSubcategory[]> = services;

export function getServiceSubcategories(categoryId: string, title = ''): ServiceSubcategory[] {
  return SERVICE_SUBCATEGORIES[getRootCategoryKey(categoryId, title)] || [];
}

