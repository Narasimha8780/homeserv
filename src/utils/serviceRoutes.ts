import type { ServiceCategory } from '../types';
import { getServiceSubcategories } from '../data/serviceSubcategories';

export const serviceSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function servicePath(categoryId: string | null, subcategoryId: string | null, categories: ServiceCategory[]) {
  if (!categoryId) return '/';
  const category = categories.find((c) => c.id === categoryId);
  const slug = serviceSlug(category?.title || categoryId);
  const service = getServiceSubcategories(categoryId, category?.title).find((s) => s.id === subcategoryId);
  return '/' + slug + (service ? '/' + serviceSlug(service.title) : '');
}

export function readServicePath(path: string, categories: ServiceCategory[]) {
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) return { categoryId: null, subcategoryId: null };
  if (parts.length > 2) return null;
  const category = categories.find((c) => serviceSlug(c.id) === parts[0].toLowerCase() || serviceSlug(c.title) === parts[0].toLowerCase());
  const categoryId = parts[0].toLowerCase() === 'all' ? 'all' : category?.id;
  if (!categoryId) return null;
  const service = parts[1] ? getServiceSubcategories(categoryId, category?.title).find((s) => serviceSlug(s.title) === parts[1].toLowerCase()) : undefined;
  if (parts[1] && !service) return null;
  return { categoryId, subcategoryId: service?.id || null };
}
