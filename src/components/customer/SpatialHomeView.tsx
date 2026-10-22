import { lazy, Suspense, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { usePopularCities } from '../../hooks/usePopularCities';
import type { Captain } from '../../types';
import { getRootCategories, getRootCategoryKey } from '../../utils/categoryHierarchy';
import { getServiceSubcategories } from '../../data/serviceSubcategories';
import { getServiceTagline } from '../../utils/serviceTaglines';
import { serviceToneStyle } from '../../utils/serviceTones';
import { matchesQuery } from '../../utils/search';
import { firstName } from '../../utils/format';
import { CaptainGrid } from './CaptainCard';
import { CategoryIcon } from '../common/CategoryIcon';
import { EmptyState } from '../ui/EmptyState';
import { Search, X, ArrowUpRight, ArrowRight, ShieldCheck, Phone, HeartHandshake, MapPin, Home, Briefcase, Sparkles, Wrench, Check, Star, BadgeCheck } from 'lucide-react';

const InteractiveHome = lazy(() => import('./InteractiveHome').then((module) => ({ default: module.InteractiveHome })));

const POPULAR = ['electrician', 'plumber', 'home-cleaning', 'spa', 'ac-repair'];

export function SpatialHomeView({ onOpenCategory, onOpenProfile, onOpenCity }: {
  onOpenCategory: (id: string) => void;
  onOpenProfile: (captain: Captain) => void;
  onOpenCity: () => void;
}) {
  const { categories, captains, searchQuery, setSearchQuery, selectedCity, setSelectedCity, currentCustomer, setRole, t } = useApp();
  const popularCities = usePopularCities();
  const services = getRootCategories(categories).filter((c) => c.isActive);
  const local = useMemo(() => captains.filter((c) => c.cityId === selectedCity.id && c.kycStatus === 'verified'), [captains, selectedCity.id]);
  const q = searchQuery.trim().toLowerCase();
  const categoryTitle = (id: string) => categories.find((c) => c.id === id)?.title || '';
  const matches = q ? services.filter((c) => c.title.toLowerCase().includes(q) || getServiceSubcategories(c.id, c.title).some((s) => s.title.toLowerCase().includes(q))) : services;
  const people = local.filter((c) => !q || matchesQuery(c, q, categoryTitle)).sort((a, b) => b.rating - a.rating);
  const popular = POPULAR.flatMap((key) => services.filter((c) => getRootCategoryKey(c.id, c.title) === key));
  const rated = local.filter((c) => c.reviewCount > 0);
  const averageRating = rated.length ? rated.reduce((sum, c) => sum + c.rating, 0) / rated.length : 0;
  const openCanonical = (key: string) => {
    const category = services.find((c) => getRootCategoryKey(c.id, c.title) === key);
    if (category) onOpenCategory(category.id);
  };
  const browse = () => document.getElementById('spatial-services')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  return <div className="spatial-dashboard">
    <div className="spatial-aurora" aria-hidden="true"><span /><span /><span /></div>
    <section className="spatial-hero" aria-labelledby="spatial-heading">
      <div className="spatial-hero-copy">
        <div className="spatial-welcome"><span />{currentCustomer ? `Welcome home, ${firstName(currentCustomer.name)}` : 'A good day starts at home'}</div>
        <h1 id="spatial-heading">Life happens.<br />Make room for<br /><span>the good things.</span></h1>
        <p>Trusted local professionals for every corner of your home — and a little time for yourself. Call or WhatsApp them directly.</p>
        <div className="spatial-search" role="search"><Search size={19} strokeWidth={2} /><input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="What can we help you with?" aria-label={t('dashboardSearch')} enterKeyHint="search" />
          {q ? <button aria-label="Clear search" onClick={() => setSearchQuery('')}><X size={17} /></button> : <button onClick={browse} aria-label="Browse home services"><ArrowRight size={18} /></button>}
        </div>
        {!q && popular.length > 0 && <div className="spatial-popular"><span>Popular:</span>{popular.map((category) => <button key={category.id} onClick={() => onOpenCategory(category.id)} style={serviceToneStyle(category.id, category.title)}><i aria-hidden="true" />{category.title}</button>)}</div>}
        <div className="spatial-stats">
          <button onClick={onOpenCity}><strong>{local.length}</strong><span><MapPin size={12} />Verified in {selectedCity.name}</span></button>
          <div><strong>{services.length}</strong><span><Sparkles size={12} />Home services</span></div>
          <div><strong>{averageRating ? averageRating.toFixed(1) : '₹0'}</strong><span>{averageRating ? <><Star size={12} />Average rating</> : <><HeartHandshake size={12} />Platform fees</>}</span></div>
        </div>
      </div>
      <div className="spatial-model-wrap">
        <Suspense fallback={<div className="interactive-home model-suspense"><Home size={60} strokeWidth={1} /><span>Preparing your home…</span></div>}>
          <InteractiveHome onExplore={openCanonical} />
        </Suspense>
      </div>
    </section>

    <section className="spatial-trust" aria-label="The HomeServ difference">
      {[[ShieldCheck, 'People you can trust', 'Every professional is ID-verified', 'violet'], [Phone, 'A real conversation', 'Call or WhatsApp them directly', 'teal'], [HeartHandshake, 'Fair, from the start', 'No commission. No platform fees.', 'coral']].map(([Icon, title, body, tone]) => {
        const Symbol = Icon as typeof ShieldCheck;
        return <div key={String(title)} className={`trust-${String(tone)}`}><span className="spatial-trust-icon"><Symbol size={22} strokeWidth={1.9} /></span><span><strong>{String(title)}</strong><small>{String(body)}</small></span></div>;
      })}
    </section>

    <section className="spatial-services" id="spatial-services" aria-labelledby="spatial-service-heading">
      <div className="spatial-section-heading"><div><span className="spatial-kicker">Good help, close to home</span><h2 id="spatial-service-heading">{q ? `Services for “${searchQuery.trim()}”` : <>What needs a little <span>care</span>?</>}</h2></div><button className="spatial-text-link" onClick={() => onOpenCategory('all')}>All professionals <ArrowUpRight size={16} /></button></div>
      <div className="spatial-service-grid">{matches.map((category) => <button key={category.id} onClick={() => onOpenCategory(category.id)} className="spatial-service-card home-service-tile" style={serviceToneStyle(category.id, category.title)} aria-label={category.title}>
        <CategoryIcon categoryId={category.id} title={category.title} iconName={category.iconName} colorClass={category.color} className="w-16 h-16" iconClassName="w-7 h-7" />
        <strong>{category.title}</strong><p>{getServiceTagline(category.id, category.title, category.tagline)}</p><ArrowUpRight size={15} className="spatial-card-arrow" />
      </button>)}</div>
      {!matches.length && <p className="spatial-no-services">No matching services. Try a different search.</p>}
    </section>

    {q ? <section className="spatial-people"><div className="spatial-section-heading"><div><span className="spatial-kicker">Local professionals</span><h2>People matching your search</h2></div><span className="spatial-count">{people.length} found</span></div>
      {people.length ? <CaptainGrid captains={people} categories={categories} onOpenProfile={onOpenProfile} /> : <EmptyState icon={<Search size={26} />} title={t('noMatch')} body={t('noMatchBody')} />}
    </section> : <>
      <section className="spatial-stories" aria-label="Find your kind of care">
        {[
          { id: 'home-cleaning', title: 'A fresh space.\nA fresh perspective.', label: 'For your home', copy: 'From a quick refresh to a deep clean. A little help makes a world of difference.', icon: Home, action: 'Find home care', className: 'home' },
          { id: 'spa', title: 'A little pause.\nAll for you.', label: 'For yourself', copy: 'Beauty, personal care and those special occasions. Make a little time for feeling good.', icon: Sparkles, action: 'Explore personal care', className: 'care' },
          { id: 'ac-repair', title: 'The everyday,\nrunning smoothly.', label: 'For peace of mind', copy: 'Find the right hands for the appliances and little fixes your home depends on.', icon: Wrench, action: 'Explore repairs', className: 'repair' },
        ].filter((item) => services.some((category) => getRootCategoryKey(category.id, category.title) === item.id)).map((item) => <button key={item.id} className={`spatial-story ${item.className}`} onClick={() => openCanonical(item.id)}>
          <span className="spatial-story-icon"><item.icon size={92} strokeWidth={1} /></span><span className="spatial-kicker">{item.label}</span><h2>{item.title}</h2><p>{item.copy}</p><span className="spatial-story-action">{item.action}<ArrowRight size={15} /></span>
        </button>)}
      </section>

      <section className="spatial-people">
        <div className="spatial-section-heading"><div><span className="spatial-kicker">Your neighbourhood knows best</span><h2>Good people in <span>{selectedCity.name}</span>.</h2></div><span className="spatial-count"><BadgeCheck size={14} />{local.length} verified professionals</span></div>
        {people.length ? <CaptainGrid captains={people.slice(0, 6)} categories={categories} onOpenProfile={onOpenProfile} /> : <div className="spatial-empty-city"><span className="spatial-empty-icon"><MapPin size={26} strokeWidth={1.8} /></span><h3>Good help is on its way to {selectedCity.name}.</h3><p>There are no verified professionals listed here yet. Explore another city or invite a professional to join.</p><div>{popularCities.filter(({ city }) => city.id !== selectedCity.id).slice(0, 4).map(({ city }) => <button key={city.id} className="chip" onClick={() => setSelectedCity(city)}>{city.name}<ArrowUpRight size={12} /></button>)}<button className="chip" onClick={onOpenCity}>Choose a city<MapPin size={12} /></button></div></div>}
      </section>

      <section className="spatial-how"><div><span className="spatial-kicker">Less effort. More living.</span><h2>Three steps.<br />One less thing to do.</h2><p>We make the introduction.<br />You take it from there.</p></div><ol>
        {[
          ['Find your service', 'Choose what you need and explore professionals in your city.'],
          ['Meet your local expert', 'Compare experience, service specialties and customer reviews.'],
          ['Make a direct connection', 'Call or WhatsApp to discuss the work and agree on a price.'],
        ].map(([title, body], index) => <li key={title}><span>0{index + 1}</span><div><h3>{title}</h3><p>{body}</p></div><Check size={17} /></li>)}
      </ol></section>

      <section className="spatial-pro"><span className="spatial-pro-symbol"><Briefcase size={28} strokeWidth={1.6} /></span><div><span className="spatial-kicker">Great at what you do?</span><h2>Your next customer could be a neighbour.</h2><p>List your service for free. Connect directly. Keep what you earn.</p></div><button onClick={() => setRole('captain')}>Join as a professional<ArrowUpRight size={17} /></button></section>
      <p className="spatial-signoff">Your home. Our people. <span>A better everyday.</span></p>
    </>}
  </div>;
}
