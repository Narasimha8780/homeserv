import { SpatialHomeView } from './SpatialHomeView';
import { Capacitor } from '@capacitor/core';
import livingRoom from '../../assets/brand/dashboard-living-room.webp';
import beautyPhoto from '../../assets/brand/dashboard-beauty.webp';
import repairPhoto from '../../assets/brand/dashboard-repair.webp';
import cleaningPhoto from '../../assets/brand/dashboard-cleaning.webp';
import React, { useMemo } from 'react';
import { usePopularCities } from '../../hooks/usePopularCities';
import { matchesQuery } from '../../utils/search';
import { useApp } from '../../context/AppContext';
import type { Captain, City } from '../../types';
import { CaptainGrid } from './CaptainCard';
import { CategoryIcon } from '../common/CategoryIcon';
import { EmptyState } from '../ui/EmptyState';
import { ALL_CATEGORIES_ICON_URL } from '../../utils/categoryIcons';
import { getRootCategories, getRootCategoryKey } from '../../utils/categoryHierarchy';
import { getServiceSubcategories } from '../../data/serviceSubcategories';
import { getServiceTagline } from '../../utils/serviceTaglines';
import { firstName } from '../../utils/format';
import { Search, X, BadgeCheck, Phone, Star, ChevronRight, ArrowUpRight, Briefcase, SearchX, MapPin, MapPinOff, House, Check, ArrowRight, ShieldCheck, HeartHandshake } from 'lucide-react';

export const SectionHeader: React.FC<{ title: React.ReactNode; meta?: React.ReactNode }> = ({ title, meta }) => (
  <div className="flex items-end justify-between gap-3 mb-5">
    <h2 className="text-xl sm:text-2xl font-bold text-ink">{title}</h2>
    {meta && <span className="text-[13px] font-semibold text-ink-3 shrink-0 pb-0.5">{meta}</span>}
  </div>
);

export const HomeView: React.FC<{
  onOpenCategory: (id: string) => void;
  onOpenProfile: (captain: Captain) => void;
  onOpenCity: () => void;
}> = ({ onOpenCategory, onOpenProfile, onOpenCity }) => {
  const { categories, captains, searchQuery, setSearchQuery, selectedCity, setSelectedCity, currentCustomer, setRole, t } = useApp();
  const popularCities = usePopularCities();
  const browserDashboard = !Capacitor.isNativePlatform();
  const activeCategories = getRootCategories(categories).filter((c) => c.isActive);
  const quickOrder = ['insta-help', 'spa', 'barber', 'home-cleaning', 'painter', 'ac-repair', 'electrician', 'plumber', 'carpenter', 'pest-control', 'interior', 'driver', 'photography', 'events'];
  const quickCategories = [...activeCategories].sort((a, b) => {
    const index = (id: string, title: string) => {
      const position = quickOrder.indexOf(getRootCategoryKey(id, title));
      return position < 0 ? quickOrder.length : position;
    };
    return index(a.id, a.title) - index(b.id, b.title);
  });
  const categoryTitle = (id: string) => categories.find((c) => c.id === id)?.title || '';
  const inCity = useMemo(
    () => captains.filter((cap) => cap.kycStatus === 'verified' && cap.cityId === selectedCity.id),
    [captains, selectedCity.id]
  );
  const q = searchQuery.trim().toLowerCase();
  const results = q ? inCity.filter((cap) => matchesQuery(cap, q, categoryTitle)).sort((a, b) => b.rating - a.rating) : [];
  const matchingCategories = q ? activeCategories.filter((c) => c.title.toLowerCase().includes(q) || getServiceSubcategories(c.id, c.title).some((service) => service.title.toLowerCase().includes(q))) : [];
  const topRated = [...inCity].sort((a, b) => b.rating - a.rating);
  const availableCount = inCity.filter((c) => c.isAvailable).length;

  const cityChips = (cities: { city: City; count: number }[]) => (
    <div className="flex flex-wrap justify-center gap-2">
      {cities.filter(({ city }) => city.id !== selectedCity.id).map(({ city, count }) => (
        <button key={city.id} onClick={() => setSelectedCity(city)} className="chip">
          {city.name}<span className="text-ink-3 font-medium">{count}</span>
        </button>
      ))}
    </div>
  );

  if (browserDashboard) return <SpatialHomeView onOpenCategory={onOpenCategory} onOpenProfile={onOpenProfile} onOpenCity={onOpenCity} />;

  return (
    <div className={`home-dashboard max-w-6xl mx-auto px-4 sm:px-6 animate-page-enter ${browserDashboard ? 'browser-dashboard' : ''}`}>
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="min-w-0 relative z-10">
          <p className={`home-eyebrow home-greeting ${browserDashboard ? 'sr-only' : ''}`}>{currentCustomer ? `${t('greeting')}, ${firstName(currentCustomer.name)}` : t('dashboardWelcome')}</p>
          {browserDashboard && <span className="new-home-kicker">LOCAL EXPERTS. EVERYDAY EASE.</span>}
          <h1 id="home-heading" className="home-headline">{browserDashboard ? 'Home services at your' : t('dashboardHeroStart')}<br /><span>{browserDashboard ? 'doorstep' : t('dashboardHeroEnd')}</span></h1>
          <p className="mt-4 text-[15px] sm:text-lg text-ink-2 leading-relaxed max-w-lg">{browserDashboard ? 'Find the right people for your home. Connect with local professionals, on your terms.' : t('dashboardIntro')}</p>
          <button onClick={onOpenCity} className="mt-4 hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-info-ink rounded-lg py-1">
            <MapPin className="w-4 h-4" /><span>{selectedCity.name}</span><ChevronRight className="w-3.5 h-3.5" />
          </button>
          <div className="home-search mt-4 sm:mt-5" role="search">
            <Search className="w-5 h-5 text-info-ink shrink-0" />
            <input
              type="search" enterKeyHint="search" value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('dashboardSearch')} aria-label={t('dashboardSearch')}
              className="min-w-0 flex-1 bg-transparent outline-none text-base text-ink py-4 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery ? (
              <button onClick={() => setSearchQuery('')} className="icon-btn !w-8 !h-8" aria-label="Clear search"><X className="w-4 h-4" /></button>
            ) : <span className="hidden sm:flex w-9 h-9 items-center justify-center rounded-xl bg-info-soft text-info-ink" aria-hidden="true"><ArrowRight className="w-4 h-4" /></span>}
          </div>
          {browserDashboard && !q && <div className="new-home-picker" aria-labelledby="services-heading">
            <h2 id="services-heading" className="sr-only">What can we help you find?</h2>
            <div className="new-home-quick-grid">{quickCategories.map((cat) => <button key={cat.id} onClick={() => onOpenCategory(cat.id)} className="home-service-tile" aria-label={cat.title}>
              <span><CategoryIcon categoryId={cat.id} title={cat.title} iconName={cat.iconName} colorClass={cat.color} className="w-12 h-12" /></span>
              <strong>{cat.title}</strong>
            </button>)}</div>
            <button className="new-home-picker-all" onClick={() => onOpenCategory('all')}>View all professionals <ArrowRight size={14} /></button>
          </div>}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-ink-2">
            <span className="flex items-center gap-1.5"><BadgeCheck className="w-4 h-4 text-info-ink" />{t('dashboardVerified')}</span>
            <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-success-ink" />{t('dashboardDirect')}</span>
            {availableCount > 0 && <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 bg-success rounded-full" />{availableCount} {t('availableOnly').toLowerCase()}</span>}
          </div>
        </div>
        {browserDashboard ? <aside className="new-home-visual" aria-label="Care for every corner of your day">
          <div className="new-home-collage">
            <figure><img src={beautyPhoto} alt="Beauty professional providing a facial treatment" fetchPriority="high" width={550} height={550} /><figcaption>Time for you.</figcaption></figure>
            <figure><img src={repairPhoto} alt="Technician servicing an air conditioner" fetchPriority="high" width={550} height={550} /><figcaption>Expert hands.</figcaption></figure>
            <figure><img src={cleaningPhoto} alt="Professional cleaning a kitchen countertop" width={550} height={550} /><figcaption>A fresh start.</figcaption></figure>
            <figure><img src={livingRoom} alt="Sunlit living room with a cream sofa and green plants" width={550} height={550} /><figcaption>More room to relax.</figcaption></figure>
          </div>
          <p className="new-home-collage-caption"><House size={15} /> Your home. Your people. Your peace of mind.</p>
        </aside> : <aside className="home-spotlight" aria-label={t('dashboardSpotlight')}>
          <House className="home-spotlight-house" strokeWidth={0.65} aria-hidden="true" />
          <span className="home-eyebrow relative">HOMESERV</span>
          <h2 className="relative mt-3 text-[1.8rem] leading-tight font-bold max-w-[16rem]">{t('dashboardSpotlight')}</h2>
          <p className="relative mt-3 text-sm leading-relaxed max-w-[15rem] text-ink-2">{t('dashboardSpotlightBody')}</p>
          <div className="relative flex items-center gap-3 mt-7" aria-hidden="true">
            {[
              ['home-cleaning', 'Home Cleaning', 'from-cyan-400 to-teal-600'],
              ['plumber', 'Plumber', 'from-cyan-500 to-blue-600'],
              ['spa', 'Beauty & Personal Care', 'from-pink-500 to-pink-700'],
            ].map(([id, title, color], i) => (
              <span key={id} className={`home-spotlight-icon ${i === 1 ? '-translate-y-2' : ''}`}>
                <CategoryIcon categoryId={id} title={title} iconName="Briefcase" colorClass={color} className="w-16 h-16 xl:w-[4.5rem] xl:h-[4.5rem]" />
              </span>
            ))}
          </div>
          <p className="relative mt-5 flex items-center gap-1.5 text-xs font-semibold text-info-ink"><Check className="w-4 h-4" />{t('dashboardNoFees')}</p>
        </aside>}
      </section>
      {browserDashboard && !q && <div className="new-home-assurances">
        {[[ShieldCheck, 'Verified professionals', 'Know who you welcome home'], [Phone, 'Connect directly', 'Call or WhatsApp your professional'], [HeartHandshake, 'No platform fees', 'Agree on the price directly']].map(([Icon, title, body]) => {
          const ItemIcon = Icon as React.ElementType;
          return <div key={String(title)}><span><ItemIcon size={22} strokeWidth={1.6} /></span><div><strong>{String(title)}</strong><p>{String(body)}</p></div></div>;
        })}
      </div>}

      {q ? (
        <section className="mt-8" aria-label={t('resultsFor', { query: searchQuery.trim() })}>
          <SectionHeader title={t('resultsFor', { query: searchQuery.trim() })} meta={`${results.length} ${t('pros')}`} />
          {matchingCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-5">
              {matchingCategories.map((c) => (
                <button key={c.id} onClick={() => onOpenCategory(c.id)} className="chip !pl-1.5">
                  <CategoryIcon categoryId={c.id} title={c.title} iconName={c.iconName} colorClass={c.color} className="w-7 h-7" iconClassName="w-4 h-4" />
                  {c.title}<ChevronRight className="w-4 h-4" />
                </button>
              ))}
            </div>
          )}
          {results.length > 0 ? <CaptainGrid captains={results} categories={categories} onOpenProfile={onOpenProfile} /> : <EmptyState icon={<SearchX className="w-7 h-7" />} title={t('noMatch')} body={t('noMatchBody')} />}
        </section>
      ) : (
        <>
          {!browserDashboard && <section className="home-services" aria-labelledby="services-heading">
            <div className="flex items-end justify-between gap-3 mb-6">
              <div><p className="home-eyebrow mb-1.5">{t('dashboardServicesEyebrow')}</p><h2 id="services-heading" className="text-xl sm:text-2xl font-bold text-ink">{t('dashboardServicesTitle')}</h2></div>
              <button onClick={() => onOpenCategory('all')} className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-info-ink shrink-0 rounded-lg py-2">
                <img src={ALL_CATEGORIES_ICON_URL} alt="" className="w-6 h-6 rounded-md" />{t('dashboardViewAll')}<ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="home-service-grid">
              {activeCategories.map((cat) => (
                <button key={cat.id} onClick={() => onOpenCategory(cat.id)} className="home-service-tile" aria-label={cat.title}>
                  <span className="home-service-art"><CategoryIcon categoryId={cat.id} title={cat.title} iconName={cat.iconName} colorClass={cat.color} className="w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 lg:w-[5.25rem] lg:h-[5.25rem]" /></span>
                  <span className="home-service-title">{cat.title}</span>
                  {browserDashboard && <ArrowUpRight className="new-service-arrow" size={17} strokeWidth={1.5} aria-hidden="true" />}
                  <span className="home-service-tagline">{getServiceTagline(cat.id, cat.title, cat.tagline)}</span>
                </button>
              ))}
            </div>
          </section>}

          {browserDashboard && <section className="new-home-collections-section" aria-labelledby="collections-heading">
            <div className="new-home-section-intro"><div><p className="home-eyebrow">A LITTLE CARE GOES A LONG WAY</p><h2 id="collections-heading">For your home. And for you.</h2></div><p>Everyday essentials, thoughtfully taken care of.</p></div>
            <div className="new-home-collections">
            {[
              { id: 'home-cleaning', title: 'Make room for a fresh start', body: 'A cleaner home. A lighter day.', action: 'Explore cleaning', photo: cleaningPhoto },
              { id: 'spa', title: 'Your well-deserved me time', body: 'Beauty and personal care, your way.', action: 'Explore beauty & care', photo: beautyPhoto },
              { id: 'ac-repair', title: 'Keep everyday life running', body: 'Find help for the appliances you rely on.', action: 'Explore appliance repair', photo: repairPhoto },
            ].flatMap((item) => activeCategories.filter((c) => getRootCategoryKey(c.id, c.title) === item.id).map((category) => ({ ...item, categoryId: category.id }))).map((item) => <button key={item.id} onClick={() => onOpenCategory(item.categoryId)} className="new-home-collection">
              <div className="new-collection-photo"><img src={item.photo} alt="" loading="lazy" width={550} height={550} /></div>
              <div className="new-collection-copy"><h3>{item.title}</h3><p>{item.body}</p><span className="new-collection-action">{item.action}<ArrowRight size={16} /></span></div>
            </button>)}
            </div>
          </section>}

          <section className="home-how" aria-labelledby="how-heading">
            <div><p className="home-eyebrow">{t('dashboardHowEyebrow')}</p><h2 id="how-heading" className="mt-2 text-xl sm:text-2xl font-bold text-ink">{t('dashboardHowTitle')}</h2></div>
            <div className="grid sm:grid-cols-3 gap-5 mt-6">
              {[
                [Search, 'dashboardStep1', 'dashboardStep1Body'],
                [Star, 'dashboardStep2', 'dashboardStep2Body'],
                [Phone, 'dashboardStep3', 'dashboardStep3Body'],
              ].map(([Icon, title, body], index) => {
                const StepIcon = Icon as React.ElementType;
                return <div key={String(title)} className="flex gap-3"><span className="home-step-icon"><StepIcon className="w-5 h-5" /></span><div><p className="text-[11px] font-bold text-info-ink mb-1">0{index + 1}</p><h3 className="text-sm font-bold text-ink">{t(String(title))}</h3><p className="mt-1 text-xs text-ink-2 leading-relaxed">{t(String(body))}</p></div></div>;
              })}
            </div>
          </section>

          <section className="mt-10 sm:mt-12">
            <SectionHeader title={t('topRatedIn', { city: selectedCity.name })} meta={`${topRated.length} ${t('pros')}`} />
            {topRated.length > 0 ? <CaptainGrid captains={topRated} categories={categories} onOpenProfile={onOpenProfile} /> : (
              <EmptyState icon={<MapPinOff className="w-7 h-7" />} title={t('emptyCity', { city: selectedCity.name })} body={t('emptyCityBody')} action={popularCities.length > 0 ? cityChips(popularCities) : undefined} />
            )}
          </section>

          <section className="home-pro-banner mt-10 sm:mt-12">
            <span className="home-step-icon !w-12 !h-12 shrink-0"><Briefcase className="w-6 h-6" /></span>
            <div className="flex-1"><h2 className="text-lg sm:text-xl font-bold text-ink">{t('listService')}</h2><p className="mt-1 text-sm text-ink-2">{t('listServiceSub')}</p></div>
            <button onClick={() => setRole('captain')} className="btn btn-primary h-11 px-5 self-start sm:self-center">{t('getStarted')}<ArrowRight className="w-4 h-4" /></button>
          </section>
          <p className="home-signoff">{t('dashboardSignature')}</p>
        </>
      )}
    </div>
  );
};
