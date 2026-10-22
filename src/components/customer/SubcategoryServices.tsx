import { Capacitor } from '@capacitor/core';
import { getServiceSymbol } from '../../utils/serviceSymbols';
import { serviceToneStyle } from '../../utils/serviceTones';
import React, { useState } from 'react';
import { Wrench } from 'lucide-react';
import { getServiceSubcategories, type ServiceSubcategory } from '../../data/serviceSubcategories';
import { getRootCategoryKey } from '../../utils/categoryHierarchy';
import { getSubcategoryIconUrl } from '../../utils/subcategoryIcons';

const ServiceArtwork: React.FC<{ id: string }> = ({ id }) => {
  const [failed, setFailed] = useState(false);
  const url = getSubcategoryIconUrl(id);
  if (!Capacitor.isNativePlatform()) {
    const Symbol = getServiceSymbol(id);
    return <span className="subcategory-art professional-service-icon" style={serviceToneStyle(id)} aria-hidden="true">{React.createElement(Symbol, { strokeWidth: 1.7 })}</span>;
  }
  return url && !failed ? (
    <img src={url} alt="" loading="lazy" width={192} height={192} onError={() => setFailed(true)} className="subcategory-art" />
  ) : <span className="subcategory-art flex items-center justify-center bg-info-soft text-info-ink"><Wrench className="w-7 h-7" /></span>;
};

export const SubcategoryServices: React.FC<{ categoryId: string; title: string; selectedId?: string; onSelect: (id: string) => void }> = ({ categoryId, title, selectedId, onSelect }) => {
  const services = getServiceSubcategories(categoryId, title);
  if (!services.length) return null;
  const hasFeaturedArtwork = ['spa', 'barber', 'plumber', 'ac-repair', 'electrician', 'driver', 'carpenter', 'painter', 'interior', 'home-cleaning', 'insta-help', 'events', 'photography'].includes(getRootCategoryKey(categoryId, title));
  const sections = Array.from(new Set(services.map(({ section }) => section || '')));
  return (
    <section className={`subcategory-services mt-7 ${hasFeaturedArtwork ? 'subcategory-featured' : ''}`} aria-labelledby="subcategory-heading">
      <h2 id="subcategory-heading" className="text-xl font-bold text-ink">Services in this category</h2>
      <p className="mt-1 text-sm text-ink-2">Confirm your required service with the professional you contact.</p>
      {sections.map((section) => (
        <div key={section} className="mt-5">
          {section && <h3 className="text-base font-bold text-ink mb-4">{section}</h3>}
          <ul className="subcategory-grid">
            {services.filter((service) => (service.section || '') === section).map((service: ServiceSubcategory) => (
              <li key={service.id} className="subcategory-tile" data-service-id={service.id}>
                <button type="button" onClick={() => onSelect(service.id)} aria-pressed={selectedId === service.id}
                  className="flex flex-col items-center gap-2 rounded-2xl p-1 focus-visible:outline-2 focus-visible:outline-blue-600 hover:bg-info-soft aria-pressed:bg-info-soft aria-pressed:ring-2 aria-pressed:ring-blue-600 w-full">
                <ServiceArtwork id={service.id} />
                <span className="subcategory-label text-xs sm:text-sm font-semibold text-ink leading-snug">{service.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
};
