import React from 'react';
import { useApp } from '../../context/AppContext';
import { getRootCategories } from '../../utils/categoryHierarchy';
import { HomeBrand } from '../ui/HomeBrand';
import { ShieldCheck } from 'lucide-react';

// Desktop/tablet only — phones use the bottom navigation instead. Every link is a real
// in-app destination (a service page, the city picker, the professional portal).
export const SiteFooter: React.FC<{ onOpenCity: () => void }> = ({ onOpenCity }) => {
  const { categories, setRole, setCustomerTab, setSelectedCategoryId, setSearchQuery, currentCustomer, selectedCity } = useApp();
  const popular = getRootCategories(categories).filter((c) => c.isActive).slice(0, 6);
  const openCategory = (id: string) => {
    setRole('customer');
    setCustomerTab('home');
    setSearchQuery('');
    setSelectedCategoryId(id);
    window.scrollTo({ top: 0 });
  };
  const openFavorites = () => {
    setRole('customer');
    setSelectedCategoryId(null);
    setCustomerTab('favorites');
    window.scrollTo({ top: 0 });
  };
  const openPortal = () => {
    setRole('captain');
    window.scrollTo({ top: 0 });
  };

  return (
    <footer className="site-footer hidden sm:block border-t border-line mt-auto">
      <div className="max-w-6xl mx-auto px-6 pt-12 pb-8">
        <div className="site-footer-grid">
          <div>
            <HomeBrand />
            <p className="mt-3 text-[13px] text-ink-3 max-w-[16rem]">Free local services directory for every Indian city.</p>
          </div>
          <nav aria-labelledby="footer-services">
            <h2 id="footer-services">Popular services</h2>
            <ul>{popular.map((c) => <li key={c.id}><button onClick={() => openCategory(c.id)}>{c.title}</button></li>)}</ul>
          </nav>
          <nav aria-labelledby="footer-customers">
            <h2 id="footer-customers">For customers</h2>
            <ul>
              <li><button onClick={() => openCategory('all')}>All professionals</button></li>
              <li><button onClick={onOpenCity}>Services in {selectedCity.name}</button></li>
              {currentCustomer && <li><button onClick={openFavorites}>My favourites</button></li>}
            </ul>
          </nav>
          <nav aria-labelledby="footer-pros">
            <h2 id="footer-pros">For professionals</h2>
            <ul>
              <li><button onClick={openPortal}>Register as a professional</button></li>
              <li><button onClick={openPortal}>Professional sign in</button></li>
            </ul>
          </nav>
        </div>
        <div className="site-footer-bottom">
          <p className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" />Directory only — HomeServ never handles bookings or payments.</p>
          <p>© {new Date().getFullYear()} HomeServ</p>
        </div>
      </div>
    </footer>
  );
};
