import React from 'react';
import { getServiceSubcategories } from '../../data/serviceSubcategories';
import type { ServiceCategory } from '../../types';
import { getRootCategoryKey } from '../../utils/categoryHierarchy';

export const CaptainSubcategorySelect: React.FC<{
  categories: ServiceCategory[];
  selectedCategories: string[];
  value: string[];
  onChange: (value: string[]) => void;
}> = ({ categories, selectedCategories, value, onChange }) => {
  const roots = new Map(selectedCategories.map((id) => {
    const cat = categories.find((c) => c.id === id);
    return [getRootCategoryKey(id, cat?.title), cat];
  }));
  return <div className="space-y-4">{[...roots].map(([key, category]) => {
    const services = getServiceSubcategories(key);
    if (!services.length) return null;
    return <fieldset key={key} className="rounded-2xl border border-line bg-surface-2 p-4">
      <legend className="px-2 text-sm font-bold text-ink">Services you offer in {category?.title || key}</legend>
      <p className="text-xs text-ink-2 mb-3">Select every service you personally offer. Customers can filter by these choices.</p>
      <div className="grid sm:grid-cols-2 gap-3">{services.map((service) =>
        <label key={service.id} className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" className="w-4 h-4 accent-blue-600" checked={value.includes(service.id)}
            onChange={() => onChange(value.includes(service.id) ? value.filter((id) => id !== service.id) : [...value, service.id])} />
          {service.title}
        </label>
      )}</div>
    </fieldset>;
  })}</div>;
};
