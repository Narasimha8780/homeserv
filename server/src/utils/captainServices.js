import { SERVICE_SUBCATEGORIES } from '../data/serviceSubcategories.js';
import { SERVICE_CATEGORIES } from '../data/serviceCategories.js';
const aliases = {
  women_spa: 'spa', 'women-spa': 'spa', 'women-s-spa': 'spa',
  men_spa: 'barber', 'men-spa': 'barber', 'men-s-salon': 'barber',
  'saree-draping': 'spa', 'mehendi-service': 'spa', 'bridal-makeup': 'spa',
  'appliance-repair': 'ac-repair',
};
export function validateCaptainSubcategories(value, categoryIds, categories = SERVICE_CATEGORIES) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string')) {
    throw new Error('Subcategories must be a list of service IDs.');
  }
  const roots = new Set(categoryIds.map((id) => {
    const category = categories.find((c) => (c.id || c._id) === id);
    const canonical = SERVICE_CATEGORIES.find((c) => c.title === category?.title)?.id;
    const key = canonical || id;
    return aliases[key] || category?.parentId || key;
  }));
  const allowed = new Set([...roots].flatMap((key) => (SERVICE_SUBCATEGORIES[key] || []).map((s) => s.id)));
  if (value.some((id) => !allowed.has(id))) {
    throw new Error('Choose subcategories belonging to your selected services.');
  }
  return [...new Set(value)];
}
