import { getCategoryIconUrl } from './categoryIcons';
import type { Captain, ServiceCategory } from '../types';
import { SERVICE_SUBCATEGORIES } from '../data/serviceSubcategories';
import { getRootCategoryKey } from './categoryHierarchy';

// Old specialist registrations are evidence for that service, never all siblings.
const legacyServices: Record<string, string> = {
  'mehendi-service': 'spa-mehendi',
  'saree-draping': 'spa-saree-draping',
  'bridal-makeup': 'spa-bridal-makeup-hairstyling',
};

export function captainOffersService(captain: Captain, serviceId: string, categories: ServiceCategory[]): boolean {
  if (captain.subcategories?.includes(serviceId)) return true;
  return captain.categories.some((id) => {
    const category = categories.find((c) => c.id === id);
    const legacy = legacyServices[id] || Object.entries(legacyServices).find(([key]) =>
      getCategoryIconUrl(id, category?.title) === getCategoryIconUrl(key)
    )?.[1];
    return legacy === serviceId;
  });
}

export function captainServiceTitles(captain: Captain): string[] {
  const ids = new Set(captain.subcategories || []);
  return Object.values(SERVICE_SUBCATEGORIES).flat().filter((s) => ids.has(s.id)).map((s) => s.title);
}

export function offeredServiceOptions(captain: Pick<Captain, 'categories'>, categories: ServiceCategory[]) {
  const roots = new Set(captain.categories.map((id) => {
    const category = categories.find((c) => c.id === id);
    return getRootCategoryKey(id, category?.title);
  }));
  return [...roots].flatMap((key) => SERVICE_SUBCATEGORIES[key] || []);
}
