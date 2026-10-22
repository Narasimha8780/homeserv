import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../../context/AppContext';
import { usePopularCities } from '../../hooks/usePopularCities';
import type { Captain, ServiceCategory } from '../../types';
import { getRootCategories, getRootCategoryKey } from '../../utils/categoryHierarchy';
import { getServiceSubcategories, SERVICE_SUBCATEGORIES } from '../../data/serviceSubcategories';
import { getSubcategoryIconUrl } from '../../utils/subcategoryIcons';
import { serviceToneStyle } from '../../utils/serviceTones';
import { ALL_CATEGORIES_ICON_URL } from '../../utils/categoryIcons';
import { matchesQuery } from '../../utils/search';
import { formatPrice } from '../../utils/format';
import { CaptainGrid } from './CaptainCard';
import { CategoryIcon } from '../common/CategoryIcon';
import { EmptyState } from '../ui/EmptyState';
import livingRoom from '../../assets/brand/dashboard-living-room.webp';
import beautyPhoto from '../../assets/brand/dashboard-beauty.webp';
import repairPhoto from '../../assets/brand/dashboard-repair.webp';
import cleaningPhoto from '../../assets/brand/dashboard-cleaning.webp';
import { Search, X, ArrowUpRight, ArrowRight, ArrowLeft, HeartHandshake, MapPin, Home, Briefcase, Star, Users, LayoutGrid, BadgeCheck, ShieldCheck, PhoneCall } from 'lucide-react';

const InteractiveHome = lazy(() => import('./InteractiveHome').then((module) => ({ default: module.InteractiveHome })));

// Service placement only: everyday home help first, then personal care and occasions.
// Categories an admin adds later (unknown keys) join the first group.
const HOME_ORDER = ['insta-help', 'home-cleaning', 'ac-repair', 'electrician', 'plumber', 'carpenter', 'painter', 'pest-control', 'interior', 'driver'];
const CARE_ORDER = ['spa', 'barber', 'photography', 'events'];
const MOST_BOOKED = ['home-cleaning-deep-cleaning', 'ac-repair-ac', 'spa-facials', 'electrician-fan-repair', 'plumber-tap-repair', 'barber-haircut-beard', 'pest-control-cockroach', 'painter-interior-painting', 'ac-repair-washing-machine', 'carpenter-furniture-repair'];

const SPOTLIGHT = [
  { id: 'home-cleaning', badge: 'Most booked', title: 'Make room for\na fresh start', body: 'Deep cleaning by verified local pros', photo: cleaningPhoto, tone: 'teal' },
  { id: 'spa', badge: 'At home', title: 'Your well-deserved\nme time', body: 'Beauty & personal care, your way', photo: beautyPhoto, tone: 'berry' },
  { id: 'ac-repair', badge: 'Same-day visits', title: 'Keep everyday\nlife running', body: 'AC & appliance repair near you', photo: repairPhoto, tone: 'indigo' },
  { id: 'interior', badge: 'New', title: 'Love where\nyou live', body: 'Interior designers in your city', photo: livingRoom, tone: 'amber' },
];

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Horizontally scrolling row with previous/next buttons (hidden on phones, where it swipes).
function Rail({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const update = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  const slide = (direction: number) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  return <section className="hs-rail-section" aria-labelledby={id}>
    <div className="hs-section-head"><h2 id={id}>{title}</h2>
      <div className="hs-rail-controls">{action}
        {!(edge.start && edge.end) && <><button className="hs-rail-arrow" onClick={() => slide(-1)} disabled={edge.start} aria-label={`Previous: ${title}`}><ArrowLeft size={18} /></button><button className="hs-rail-arrow" onClick={() => slide(1)} disabled={edge.end} aria-label={`Next: ${title}`}><ArrowRight size={18} /></button></>}
      </div>
    </div>
    <div className="hs-rail" ref={rail}>{children}</div>
  </section>;
}

export function SpatialHomeView({ onOpenCategory, onOpenProfile, onOpenCity }: {
  onOpenCategory: (id: string) => void;
  onOpenProfile: (captain: Captain) => void;
  onOpenCity: () => void;
}) {
  const { categories, captains, searchQuery, setSearchQuery, selectedCity, setSelectedCity, setRole, openService, t } = useApp();
  const popularCities = usePopularCities();
  const services = getRootCategories(categories).filter((c) => c.isActive);
  const local = useMemo(() => captains.filter((c) => c.cityId === selectedCity.id && c.kycStatus === 'verified'), [captains, selectedCity.id]);
  const q = searchQuery.trim().toLowerCase();
  const categoryTitle = (id: string) => categories.find((c) => c.id === id)?.title || '';
  const matches = q ? services.filter((c) => c.title.toLowerCase().includes(q) || getServiceSubcategories(c.id, c.title).some((s) => s.title.toLowerCase().includes(q))) : services;
  const people = local.filter((c) => !q || matchesQuery(c, q, categoryTitle)).sort((a, b) => b.rating - a.rating);
  const rated = local.filter((c) => c.reviewCount > 0);
  const averageRating = rated.length ? rated.reduce((sum, c) => sum + c.rating, 0) / rated.length : 0;
  const keyOf = (c: ServiceCategory) => getRootCategoryKey(c.id, c.title);
  const rank = (order: string[], c: ServiceCategory) => { const i = order.indexOf(keyOf(c)); return i < 0 ? order.length : i; };
  const homeServices = matches.filter((c) => !CARE_ORDER.includes(keyOf(c))).sort((a, b) => rank(HOME_ORDER, a) - rank(HOME_ORDER, b));
  const careServices = matches.filter((c) => CARE_ORDER.includes(keyOf(c))).sort((a, b) => rank(CARE_ORDER, a) - rank(CARE_ORDER, b));
  const byKey = (key: string) => services.find((c) => keyOf(c) === key);
  const spotlight = SPOTLIGHT.flatMap((item) => { const c = byKey(item.id); return c ? [{ ...item, categoryId: c.id }] : []; });

  // Lowest listed starting price per root category in this city, for "From ₹…" on service cards.
  const fromPrice = useMemo(() => {
    const prices: Record<string, number> = {};
    for (const captain of local) {
      if (captain.startingPrice == null) continue;
      for (const id of captain.categories) {
        const key = getRootCategoryKey(id, categories.find((c) => c.id === id)?.title);
        prices[key] = Math.min(prices[key] ?? Infinity, captain.startingPrice);
      }
    }
    return prices;
  }, [local, categories]);

  const serviceCard = (rootKey: string, serviceId: string) => {
    const category = byKey(rootKey);
    const service = SERVICE_SUBCATEGORIES[rootKey]?.find((s) => s.id === serviceId);
    const icon = getSubcategoryIconUrl(serviceId);
    if (!category || !service || !icon) return null;
    const price = fromPrice[rootKey];
    return <button key={serviceId} className="hs-card" style={serviceToneStyle(serviceId)} onClick={() => { setSearchQuery(''); openService(category.id, serviceId); window.scrollTo({ top: 0 }); }}>
      <span className="hs-card-art"><img src={icon} alt="" loading="lazy" width={192} height={192} /></span>
      <strong>{service.title}</strong>
      <small>{category.title}</small>
      <span className="hs-card-meta">{price !== undefined ? <>From <b>{formatPrice(price)}</b></> : <><BadgeCheck size={13} />Verified pros</>}</span>
    </button>;
  };
  const rootOfService = (id: string) => Object.keys(SERVICE_SUBCATEGORIES).find((key) => SERVICE_SUBCATEGORIES[key].some((s) => s.id === id)) || '';
  const mostBooked = MOST_BOOKED.map((id) => serviceCard(rootOfService(id), id)).filter(Boolean);
  const categoryRail = (keys: string[]) => keys.flatMap((key) => (SERVICE_SUBCATEGORIES[key] || []).map((s) => serviceCard(key, s.id))).filter(Boolean);
  const beautyCards = categoryRail(['spa']);
  const cleaningCards = categoryRail(['home-cleaning', 'insta-help', 'pest-control']);
  const seeAll = (key: string) => { const c = byKey(key); return c ? <button className="hs-see-all" onClick={() => onOpenCategory(c.id)}>See all</button> : null; };

  const tile = (category: ServiceCategory) => <li key={category.id}><button onClick={() => onOpenCategory(category.id)} className="hs-tile">
    <span className="hs-tile-art"><CategoryIcon categoryId={category.id} title={category.title} iconName={category.iconName} colorClass={category.color} className="w-12 h-12" iconClassName="w-6 h-6" /></span>
    <span className="hs-tile-label">{category.title}</span>
  </button></li>;

  return <div className="hs-home">
    <section className={`hs-hero ${q ? 'is-searching' : ''}`} aria-labelledby="hs-heading">
      <div className="hs-hero-main">
        <div className="hs-intro">
          <h1 id="hs-heading">Home services at your doorstep</h1>
          <div className="hs-search" role="search"><Search size={18} strokeWidth={2} /><input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search for ‘Electrician’" aria-label={t('dashboardSearch')} enterKeyHint="search" />
            {q && <button aria-label="Clear search" onClick={() => setSearchQuery('')}><X size={17} /></button>}
          </div>
          {!q && <div className="hs-promo" aria-hidden="true"><strong>Verified local pros</strong><span>Call or WhatsApp directly</span><em>₹0 platform fees</em><BadgeCheck className="hs-promo-mark" size={84} strokeWidth={1.2} /></div>}
        </div>

        <div className="hs-panel" id="spatial-services">
          {q && <p className="hs-panel-note">{matches.length ? `Services matching “${searchQuery.trim()}”` : 'No matching services. Try a different search.'}</p>}
          {(homeServices.length > 0 || !q) && <ul className="hs-grid" aria-label="Home services">
            {homeServices.map(tile)}
            {!q && <li><button onClick={() => onOpenCategory('all')} className="hs-tile">
              <span className="hs-tile-art">{ALL_CATEGORIES_ICON_URL ? <img src={ALL_CATEGORIES_ICON_URL} alt="" className="w-12 h-12 rounded-[24%] object-cover" /> : <LayoutGrid size={26} />}</span>
              <span className="hs-tile-label">All services</span>
            </button></li>}
          </ul>}
          {careServices.length > 0 && <>
            <h2 className="hs-panel-heading">Beauty, events &amp; more</h2>
            <ul className="hs-grid" aria-label="Beauty, events and more">{careServices.map(tile)}</ul>
          </>}
        </div>

        <div className="hs-stats">
          <div><Star size={28} strokeWidth={1.4} /><span><strong>{averageRating ? averageRating.toFixed(1) : 'New'}</strong><small>Service rating</small></span></div>
          <button onClick={onOpenCity}><Users size={28} strokeWidth={1.4} /><span><strong>{local.length}</strong><small>Verified in {selectedCity.name}</small></span></button>
          <div><HeartHandshake size={28} strokeWidth={1.4} /><span><strong>₹0</strong><small>Platform fees</small></span></div>
        </div>
      </div>

      {!q && <div className="hs-collage" aria-hidden="true">
        <img src={beautyPhoto} alt="" width={700} height={466} fetchPriority="high" />
        <img src={cleaningPhoto} alt="" width={700} height={466} fetchPriority="high" />
        <img src={repairPhoto} alt="" width={700} height={466} />
        <img src={livingRoom} alt="" width={1100} height={550} />
      </div>}
    </section>

    {q ? <section className="spatial-people"><div className="spatial-section-heading"><div><h2>People matching your search</h2></div><span className="spatial-count">{people.length} found</span></div>
      {people.length ? <CaptainGrid captains={people} categories={categories} onOpenProfile={onOpenProfile} /> : <EmptyState icon={<Search size={26} />} title={t('noMatch')} body={t('noMatchBody')} />}
    </section> : <>
      {spotlight.length > 0 && <Rail id="hs-spotlight" title="In the spotlight">
        {spotlight.map((item) => <button key={item.id} className={`hs-spot tone-${item.tone}`} onClick={() => onOpenCategory(item.categoryId)}>
          <img src={item.photo} alt="" loading="lazy" />
          <span className="hs-spot-copy"><span className="hs-spot-badge">{item.badge}</span><strong>{item.title}</strong><small>{item.body}</small><span className="hs-spot-action">Explore<ArrowRight size={15} /></span></span>
        </button>)}
      </Rail>}

      {mostBooked.length > 0 && <Rail id="hs-most-booked" title="Most booked services">{mostBooked}</Rail>}

      <section className="hs-promise" aria-label="The HomeServ promise">
        {[[ShieldCheck, 'ID-verified professionals', 'Every listing is checked before it goes live.'], [PhoneCall, 'Talk to them directly', 'Call or WhatsApp — no middleman, no waiting.'], [HeartHandshake, 'No platform fees', 'Agree on the price with your professional.']].map(([Icon, title, body]) => {
          const Symbol = Icon as typeof ShieldCheck;
          return <div key={String(title)}><Symbol size={22} strokeWidth={1.7} /><span><strong>{String(title)}</strong><small>{String(body)}</small></span></div>;
        })}
      </section>

      {beautyCards.length > 0 && <Rail id="hs-beauty" title="Beauty & personal care at home" action={seeAll('spa')}>{beautyCards}</Rail>}
      {cleaningCards.length > 0 && <Rail id="hs-cleaning" title="Cleaning & home care" action={seeAll('home-cleaning')}>{cleaningCards}</Rail>}

      <section className="spatial-people">
        <div className="spatial-section-heading"><div><h2>Top-rated professionals in {selectedCity.name}</h2></div><span className="spatial-count"><BadgeCheck size={14} />{local.length} verified</span></div>
        {people.length ? <CaptainGrid captains={people.slice(0, 6)} categories={categories} onOpenProfile={onOpenProfile} /> : <div className="spatial-empty-city"><span className="spatial-empty-icon"><MapPin size={26} strokeWidth={1.8} /></span><h3>Good help is on its way to {selectedCity.name}.</h3><p>There are no verified professionals listed here yet. Explore another city or invite a professional to join.</p><div>{popularCities.filter(({ city }) => city.id !== selectedCity.id).slice(0, 4).map(({ city }) => <button key={city.id} className="chip" onClick={() => setSelectedCity(city)}>{city.name}<ArrowUpRight size={12} /></button>)}<button className="chip" onClick={onOpenCity}>Choose a city<MapPin size={12} /></button></div></div>}
      </section>

      <section className="hs-explore" aria-labelledby="hs-explore-heading">
        <div><span className="spatial-kicker">Explore in 3D</span><h2 id="hs-explore-heading">Every corner of your home, taken care of.</h2><p>Turn the house and tap a pin to find the right professional for that room — from the sofa to the kitchen sink.</p></div>
        <div className="spatial-model-wrap">
          <Suspense fallback={<div className="interactive-home model-suspense"><Home size={60} strokeWidth={1} /><span>Preparing your home…</span></div>}>
            <InteractiveHome onExplore={(key) => { const category = byKey(key); if (category) onOpenCategory(category.id); }} />
          </Suspense>
        </div>
      </section>

      <section className="hs-steps" aria-labelledby="hs-steps-heading">
        <h2 id="hs-steps-heading">How HomeServ works</h2>
        <ol>{[
          ['Find your service', 'Choose what you need and explore professionals in your city.'],
          ['Meet your local expert', 'Compare experience, specialties and customer reviews.'],
          ['Make a direct connection', 'Call or WhatsApp to discuss the work and agree on a price.'],
        ].map(([title, body], index) => <li key={title}><span>{index + 1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
      </section>

      <section className="spatial-pro"><span className="spatial-pro-symbol"><Briefcase size={26} strokeWidth={1.6} /></span><div><h2>Are you a professional?</h2><p>List your service for free, get calls from customers nearby and keep everything you earn.</p></div><button onClick={() => setRole('captain')}>Register as a professional<ArrowUpRight size={17} /></button></section>
    </>}
  </div>;
}
