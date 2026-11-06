import { servicePath, readServicePath } from '../utils/serviceRoutes';
import React, { createContext, useContext, useState, useEffect, useMemo, useRef, type ReactNode } from 'react';
import type {
  AppRole,
  AppLanguage,
  AppTheme,
  City,
  ServiceCategory,
  ServiceCategoryId,
  Captain,
  Review,
  Customer,
  LgdRef,
} from '../types';
import { api, accountApi, getSessionToken, saveSessionToken } from '../utils/api';
import { translations } from '../i18n/translations';
import { soundFx } from '../utils/audio';
import { applyTheme, resolveTheme, type ResolvedTheme } from '../utils/theme';

export type OtpPurpose = 'signup' | 'reset';
export type AccountRole = 'customer' | 'captain';

// Proof that a number was just verified by OTP; sign-up and PIN reset take this
// token instead of a phone number.
export interface PhoneVerification {
  verificationToken: string;
  phone: string;
}

export interface OtpSendResult {
  mockOtp?: string;
  resendAfter?: number;
}

export interface CaptainRegistrationInput {
  subcategories?: string[];
  name: string;
  pin: string;
  verificationToken: string;
  whatsapp: string;
  avatar: string;
  cityId: City['id'];
  areas: string[];
  categories: ServiceCategoryId[];
  experienceYears: number;
  bio: string;
  languages: string[];
  startingPrice?: number;
}

interface AppContextType {
  role: AppRole;
  setRole: (role: AppRole) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  resolvedTheme: ResolvedTheme;

  customerTab: 'home' | 'favorites';
  setCustomerTab: (tab: 'home' | 'favorites') => void;
  selectedSubcategoryId: string | null;
  setSelectedSubcategoryId: (id: string | null) => void;
  selectedCategoryId: string | null;
  setSelectedCategoryId: (id: string | null) => void;
  captainTab: 'dashboard' | 'reviews' | 'kyc';
  setCaptainTab: (tab: 'dashboard' | 'reviews' | 'kyc') => void;
  adminTab: 'overview' | 'kyc' | 'categories' | 'cities';
  setAdminTab: (tab: 'overview' | 'kyc' | 'categories' | 'cities') => void;

  selectedCity: City;
  setSelectedCity: (city: City) => void;
  allCities: City[];
  addCity: (name: string, state: string, lgd?: LgdRef) => Promise<City>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  categories: ServiceCategory[];
  captains: Captain[];
  reviews: Review[];
  favorites: string[];

  isLoading: boolean;
  loadError: string | null;

  activeCaptainId: string | null;
  setActiveCaptainId: (id: string | null) => void;
  currentCaptain: Captain | null;

  currentCustomer: Customer | null;
  signUpCustomer: (name: string, pin: string, verificationToken: string) => Promise<Customer>;
  signInCustomer: (phone: string, pin: string) => Promise<Customer>;
  resetPinWithVerification: (verificationToken: string, pin: string, role?: AccountRole) => Promise<void>;
  signOutCustomer: () => void;
  deleteCurrentAccount: () => Promise<void>;

  toggleFavorite: (captainId: string) => void;
  isFavorite: (captainId: string) => boolean;
  recordContactClick: (captainId: string) => void;
  recordProfileView: (captainId: string) => void;
  submitReview: (captainId: string, customerName: string, rating: number, comment: string) => Promise<void>;

  registerCaptain: (input: CaptainRegistrationInput) => Promise<Captain>;
  sendOtp: (phone: string, purpose: OtpPurpose, role: AccountRole) => Promise<OtpSendResult>;
  verifyOtpCode: (phone: string, code: string) => Promise<PhoneVerification>;
  signInCaptain: (phone: string, pin: string) => Promise<Captain>;
  updateCaptainProfile: (id: string, updates: Partial<Captain>) => void;
  toggleAvailability: (id: string) => void;

  approveCaptainKyc: (id: string) => Promise<void>;
  rejectCaptainKyc: (id: string) => Promise<void>;
  toggleCategoryActive: (id: ServiceCategoryId) => Promise<void>;
  addCategory: (title: string, iconName: string) => Promise<void>;
  toggleCityActive: (id: string) => Promise<void>;

  resetToDefault: () => void;
  reloadData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const PREFS_KEY = 'homeserv_prefs_v1';
const APPEARANCE_VERSION = 1;

interface SavedPrefs {
  appearanceVersion?: number;
  favorites?: string[];
  language?: AppLanguage;
  theme?: AppTheme;
  activeCaptainId?: string | null;
  currentCustomer?: Customer | null;
  selectedCityId?: string | null;
}

// Read once, synchronously, so the first render already has the saved values — loading them
// in an effect raced the "save prefs" effect, which could overwrite them with defaults.
function readPrefs(): SavedPrefs {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  } catch {
    return {};
  }
}

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [initialPrefs] = useState(readPrefs);
  const [role, setRole] = useState<AppRole>('customer');
  const [language, setLanguage] = useState<AppLanguage>(initialPrefs.language || 'en');
  // Move older installations to the white dashboard once, keeping their other
  // preferences. Theme choices made after this update remain saved.
  const [theme, setTheme] = useState<AppTheme>(
    initialPrefs.appearanceVersion === APPEARANCE_VERSION ? initialPrefs.theme || 'light' : 'light'
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme(theme));
  const [customerTab, setCustomerTab] = useState<'home' | 'favorites'>('home');
  const [selectedCategoryId, setCategoryState] = useState<string | null>(null);
  const [captainTab, setCaptainTab] = useState<'dashboard' | 'reviews' | 'kyc'>('dashboard');
  const [adminTab, setAdminTab] = useState<'overview' | 'kyc' | 'categories' | 'cities'>('overview');

  const [allCities, setAllCities] = useState<City[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(initialPrefs.selectedCityId || null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [selectedSubcategoryId, setSubcategoryState] = useState<string | null>(null);
  const routeInitialized = useRef(false);
  const writeServiceRoute = (categoryId: string | null, subcategoryId: string | null) => {
    const path = servicePath(categoryId, subcategoryId, categories);
    if (window.location.pathname !== path) {
      window.history.pushState({ homeservCat: categoryId }, '', path);
    }
  };
  const setSelectedCategoryId = (id: string | null) => {
    setCategoryState(id);
    setSubcategoryState(null);
    writeServiceRoute(id, null);
  };
  const setSelectedSubcategoryId = (id: string | null) => {
    setSubcategoryState(id);
    writeServiceRoute(selectedCategoryId, id);
  };
  useEffect(() => {
    if (!categories.length) return;
    const restore = () => {
      const route = readServicePath(window.location.pathname, categories);
      if (route?.categoryId) setRole('customer');
      setCategoryState(route?.categoryId || null);
      setSubcategoryState(route?.subcategoryId || null);
      setCustomerTab('home');
      setSearchQuery('');
      window.scrollTo({ top: 0 });
    };
    if (!routeInitialized.current) {
      routeInitialized.current = true;
      restore();
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [categories]);
  const [captains, setCaptains] = useState<Captain[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [favorites, setFavorites] = useState<string[]>(initialPrefs.favorites || []);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Saved profile data is not proof of identity. Restore only after the server
  // validates a session, including when upgrading from the old local login.
  const [activeCaptainId, setCaptainId] = useState<string | null>(null);
  const [currentCustomer, setCurrentCustomer] = useState<Customer | null>(null);
  const setActiveCaptainId = (id: string | null) => {
    if (!id) {
      void accountApi('captain').signout().catch(() => {});
      saveSessionToken('captain', null);
    }
    setCaptainId(id);
  };

  useEffect(() => {
    let disposed = false;
    const clear = (accountRole: AccountRole) => {
      if (accountRole === 'captain') setCaptainId(null);
      else setCurrentCustomer(null);
    };
    const check = async () => {
      await Promise.all((['customer', 'captain'] as const).map(async (accountRole) => {
        const token = getSessionToken(accountRole);
        if (!token) { if (!disposed) clear(accountRole); return; }
        try {
          const result = await accountApi(accountRole).session<{ role: AccountRole; account: Customer & Captain }>();
          if (disposed || getSessionToken(accountRole) !== token) return;
          if (accountRole === 'customer') setCurrentCustomer(result.account);
          else {
            setCaptains((prev) => [...prev.filter((c) => c.id !== result.account.id), result.account]);
            setCaptainId(result.account.id);
          }
        } catch {
          // API clears invalid credentials on 401. Network failures do not log
          // users out; restoration remains blocked until a successful check.
          if (!disposed && !getSessionToken(accountRole)) clear(accountRole);
        }
      }));
    };
    const onSignout = (event: Event) => clear((event as CustomEvent<AccountRole>).detail);
    void check();
    const timer = window.setInterval(() => { if (!document.hidden) void check(); }, 15000);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    window.addEventListener('storage', check);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('homeserv:account-signout', onSignout);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      window.removeEventListener('storage', check);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('homeserv:account-signout', onSignout);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ appearanceVersion: APPEARANCE_VERSION, favorites, language, theme, activeCaptainId, currentCustomer, selectedCityId })
      );
    } catch {
      // ignore
    }
  }, [favorites, language, theme, activeCaptainId, currentCustomer, selectedCityId]);

  // Apply the theme, and keep following the OS setting while on "system".
  useEffect(() => {
    const update = () => {
      const resolved = resolveTheme(theme);
      setResolvedTheme(resolved);
      applyTheme(resolved);
    };
    update();
    if (theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Load all data from the API on startup
  const loadAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [citiesRes, categoriesRes, captainsRes, reviewsRes] = await Promise.all([
        api.get<City[]>('/cities'),
        api.get<ServiceCategory[]>('/categories'),
        api.get<Captain[]>('/captains'),
        api.get<Review[]>('/reviews'),
      ]);
      setAllCities(citiesRes);
      setCategories(categoriesRes);
      setCaptains(captainsRes);
      setReviews(reviewsRes);
      setSelectedCityId(
        (prev) =>
          (prev && citiesRes.some((c) => c.id === prev) ? prev : null) ||
          citiesRes.find((c) => c.isActive)?.id ||
          citiesRes[0]?.id ||
          null
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCity = useMemo(
    () => allCities.find((c) => c.id === selectedCityId) || allCities[0],
    [allCities, selectedCityId]
  );
  // Cities can come from outside the startup list (GPS lookup, a place someone just added),
  // so make sure the chosen one is in allCities before selecting it.
  const setSelectedCity = (city: City) => {
    setAllCities((prev) => (prev.some((c) => c.id === city.id) ? prev : [...prev, city]));
    setSelectedCityId(city.id);
  };

  const addCity = async (name: string, state: string, lgd?: LgdRef): Promise<City> => {
    const city = await api.post<City>('/cities', lgd ? { lgd } : { name, state });
    setAllCities((prev) => (prev.some((c) => c.id === city.id) ? prev : [...prev, city]));
    return city;
  };

  const currentCaptain = useMemo(
    () => captains.find((c) => c.id === activeCaptainId) || null,
    [captains, activeCaptainId]
  );

  const t = (key: string, vars?: Record<string, string | number>): string => {
    const langDict = translations[language] || translations.en;
    const text = langDict[key] || translations.en[key] || key;
    return vars ? text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m)) : text;
  };

  const toggleFavorite = (captainId: string) => {
    soundFx.playTap();
    setFavorites((prev) =>
      prev.includes(captainId) ? prev.filter((id) => id !== captainId) : [...prev, captainId]
    );
  };

  const isFavorite = (captainId: string) => favorites.includes(captainId);

  const recordContactClick = (captainId: string) => {
    setCaptains((prev) =>
      prev.map((c) => (c.id === captainId ? { ...c, contactClicks: c.contactClicks + 1 } : c))
    );
    api.patch(`/captains/${captainId}/contact`, {}).catch(() => {});
  };

  const recordProfileView = (captainId: string) => {
    setCaptains((prev) =>
      prev.map((c) => (c.id === captainId ? { ...c, profileViews: c.profileViews + 1 } : c))
    );
    api.patch(`/captains/${captainId}/view`, {}).catch(() => {});
  };

  const submitReview = async (captainId: string, customerName: string, rating: number, comment: string) => {
    const { review, captain } = await api.post<{ review: Review; captain: Captain }>('/reviews', {
      captainId,
      customerName,
      rating,
      comment,
    });
    soundFx.playSuccess();
    setReviews((prev) => [review, ...prev]);
    setCaptains((prev) => prev.map((c) => (c.id === captainId ? captain : c)));
  };

  const registerCaptain = async (input: CaptainRegistrationInput): Promise<Captain> => {
    const { captain, sessionToken } = await api.post<{ captain: Captain; sessionToken: string }>('/captains', input);
    saveSessionToken('captain', sessionToken);
    soundFx.playSuccess();
    setCaptains((prev) => [captain, ...prev]);
    setActiveCaptainId(captain.id);
    return captain;
  };

  const sendOtp = async (phone: string, purpose: OtpPurpose, role: AccountRole): Promise<OtpSendResult> =>
    api.post<OtpSendResult>('/auth/send-otp', { phone, purpose, role });

  const verifyOtpCode = async (phone: string, code: string): Promise<PhoneVerification> =>
    api.post<PhoneVerification>('/auth/otp/verify', { phone, code });

  const signUpCustomer = async (name: string, pin: string, verificationToken: string): Promise<Customer> => {
    const { customer, sessionToken } = await api.post<{ customer: Customer; sessionToken: string }>('/customers/signup', {
      name,
      pin,
      verificationToken,
    });
    soundFx.playSuccess();
    saveSessionToken('customer', sessionToken);
    setCurrentCustomer(customer);
    return customer;
  };

  const signInCustomer = async (phone: string, pin: string): Promise<Customer> => {
    const { customer, sessionToken } = await api.post<{ customer: Customer; sessionToken: string }>('/customers/signin', { phone, pin });
    soundFx.playSuccess();
    saveSessionToken('customer', sessionToken);
    setCurrentCustomer(customer);
    return customer;
  };

  const signInCaptain = async (phone: string, pin: string): Promise<Captain> => {
    const { captain, sessionToken } = await api.post<{ captain: Captain; sessionToken: string }>('/auth/captain/signin', { phone, pin });
    soundFx.playSuccess();
    saveSessionToken('captain', sessionToken);
    setCaptains((prev) => (prev.some((c) => c.id === captain.id) ? prev : [captain, ...prev]));
    setActiveCaptainId(captain.id);
    return captain;
  };

  // They just proved they hold the number, so signing them straight in is safe.
  const resetPinWithVerification = async (
    verificationToken: string,
    pin: string,
    role: AccountRole = 'customer',
  ) => {
    if (role === 'captain') {
      const { captain, sessionToken } = await api.post<{ captain: Captain; sessionToken: string }>('/auth/captain/reset-pin', { verificationToken, pin });
      saveSessionToken('captain', sessionToken);
      setCaptains((prev) => (prev.some((c) => c.id === captain.id) ? prev : [captain, ...prev]));
      setActiveCaptainId(captain.id);
    } else {
      const { customer, sessionToken } = await api.post<{ customer: Customer; sessionToken: string }>('/customers/reset-pin', { verificationToken, pin });
      saveSessionToken('customer', sessionToken);
      setCurrentCustomer(customer);
    }
    soundFx.playSuccess();
  };

  const signOutCustomer = () => {
    void accountApi('customer').signout().catch(() => {});
    saveSessionToken('customer', null);
    setCurrentCustomer(null);
  };

  const deleteCurrentAccount = async () => {
    const accountRole = role === 'captain' ? 'captain' : 'customer';
    const deletedId = accountRole === 'captain' ? activeCaptainId : currentCustomer?.id;
    if (!deletedId || !getSessionToken(accountRole)) throw new Error('Please sign in again before deleting your account.');
    await accountApi(accountRole).delete();
    saveSessionToken(accountRole, null);
    if (accountRole === 'captain') {
      setCaptainId(null);
      setCaptains((prev) => prev.filter((c) => c.id !== deletedId));
      setReviews((prev) => prev.filter((r) => r.captainId !== deletedId));
    } else {
      setCurrentCustomer(null);
      setFavorites([]);
      setReviews([]);
      void api.get<Review[]>('/reviews').then(setReviews).catch(() => {});
    }
    setRole('customer');
    setCustomerTab('home');
    setSelectedCategoryId(null);
    setSearchQuery('');
  };

  const updateCaptainProfile = (id: string, updates: Partial<Captain>) => {
    soundFx.playTap();
    setCaptains((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
    api.patch(`/captains/${id}`, updates).catch(() => {});
  };

  const toggleAvailability = (id: string) => {
    soundFx.playTap();
    const current = captains.find((c) => c.id === id);
    if (!current) return;
    const isAvailable = !current.isAvailable;
    setCaptains((prev) => prev.map((c) => (c.id === id ? { ...c, isAvailable } : c)));
    api.patch(`/captains/${id}`, { isAvailable }).catch(() => {});
  };

  const approveCaptainKyc = async (id: string) => {
    const captain = await api.patch<Captain>(`/admin/captains/${id}/verification`, { kycStatus: 'verified' });
    setCaptains((prev) => prev.map((c) => c.id === id ? captain : c));
    soundFx.playSuccess();
  };

  const rejectCaptainKyc = async (id: string) => {
    const captain = await api.patch<Captain>(`/admin/captains/${id}/verification`, { kycStatus: 'rejected' });
    setCaptains((prev) => prev.map((c) => c.id === id ? captain : c));
  };

  const toggleCategoryActive = async (id: ServiceCategoryId) => {
    const category = await api.patch<ServiceCategory>(`/admin/categories/${id}/toggle`, {});
    setCategories((prev) => prev.map((c) => c.id === id ? category : c));
  };

  const toggleCityActive = async (id: string) => {
    const city = await api.patch<City>(`/admin/cities/${id}/toggle`, {});
    setAllCities((prev) => prev.map((c) => c.id === id ? city : c));
  };

  const addCategory = async (title: string, iconName: string) => {
    const category = await api.post<ServiceCategory>('/admin/categories', { title, iconName });
    soundFx.playSuccess();
    setCategories((prev) => [...prev, category]);
  };

  const resetToDefault = () => {
    localStorage.removeItem(PREFS_KEY);
    setFavorites([]);
    setLanguage('en');
    setTheme('dark');
    setSelectedCityId(null);
    setActiveCaptainId(null);
    signOutCustomer();
    loadAll();
  };

  return (
    <AppContext.Provider
      value={{
        role,
        setRole,
        language,
        setLanguage,
        t,
        theme,
        setTheme,
        resolvedTheme,
        customerTab,
        setCustomerTab,
        selectedSubcategoryId,
        setSelectedSubcategoryId,
        selectedCategoryId,
        setSelectedCategoryId,
        captainTab,
        setCaptainTab,
        adminTab,
        setAdminTab,
        selectedCity,
        setSelectedCity,
        allCities,
        addCity,
        searchQuery,
        setSearchQuery,
        categories,
        captains,
        reviews,
        favorites,
        isLoading,
        loadError,
        activeCaptainId,
        setActiveCaptainId,
        currentCaptain,
        currentCustomer,
        signUpCustomer,
        signInCustomer,
        resetPinWithVerification,
        signOutCustomer,
        deleteCurrentAccount,
        toggleFavorite,
        isFavorite,
        recordContactClick,
        recordProfileView,
        submitReview,
        registerCaptain,
        sendOtp,
        verifyOtpCode,
        signInCaptain,
        updateCaptainProfile,
        toggleAvailability,
        approveCaptainKyc,
        rejectCaptainKyc,
        toggleCategoryActive,
        addCategory,
        toggleCityActive,
        resetToDefault,
        reloadData: loadAll,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
