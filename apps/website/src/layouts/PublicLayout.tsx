import {
  Bell,
  Calendar,
  ChevronDown,
  Compass,
  Globe,
  Home,
  Mail,
  MapPin,
  Menu as MenuIcon,
  MessageCircle,
  MoreHorizontal,
  Search,
  Send,
  Type,
  X,
  Youtube,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { LOCALE_META, SUPPORTED_LOCALES, type SupportedLocale } from '@ijtema/shared';
import { publicApi } from '../services/api';
import { usePreferencesStore, type FontScale } from '../stores/usePreferencesStore';
import { IjtemaLogo } from '../components/IjtemaLogo';
import { registerWebMcpTools } from '../utils/webMcp';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { locale, setLocale, fontScale, setFontScale } = usePreferencesStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const isHome = location.pathname === '/';
  const isTransparent = isHome && !scrolled && !mobileMenuOpen && !searchOpen;

  const homeQuery = useQuery({
    queryKey: ['public-home'],
    queryFn: () => publicApi.getHome(),
    staleTime: 60_000,
  });

  const sortByOrder = <T extends { order?: number; isVisible: boolean; isExternal?: boolean; label: string; href: string }>(items?: T[]) =>
    items
      ? [...items].filter((i) => i.isVisible).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : undefined;

  const isExternalDestination = (item: { href: string; isExternal?: boolean }) =>
    Boolean(item.isExternal || /^(https?:|mailto:|tel:)/i.test(item.href));

  const settings = homeQuery.data?.data?.settings;
  const headerItems = sortByOrder(homeQuery.data?.data?.menus?.header?.items) ?? [
    { label: t('nav.home'), href: '/', isVisible: true },
    { label: t('nav.allIjtema'), href: '/ijtema', isVisible: true },
    { label: t('nav.calendar'), href: '/calendar', isVisible: true },
    { label: t('nav.announcements'), href: '/announcements', isVisible: true },
    { label: t('nav.blog'), href: '/blog', isVisible: true },
    { label: t('nav.contact'), href: '/contact', isVisible: true },
  ];

  const footerQuick = sortByOrder(homeQuery.data?.data?.menus?.footer_quick?.items) ?? [
    { label: 'All Ijtema', href: '/ijtema', isVisible: true },
    { label: 'Ijtema Calendar', href: '/calendar', isVisible: true },
    { label: 'Browse States', href: '/states', isVisible: true },
    { label: 'Guides & Blog', href: '/blog', isVisible: true },
    { label: 'Guidelines', href: '/guidelines', isVisible: true },
    { label: 'FAQs', href: '/faqs', isVisible: true },
    { label: 'Contact & Help', href: '/contact', isVisible: true },
  ];

  const footerLegal = sortByOrder(homeQuery.data?.data?.menus?.footer_legal?.items) ?? [
    { label: 'About Us', href: '/pages/about-us', isVisible: true },
    { label: 'Privacy Policy', href: '/pages/privacy-policy', isVisible: true },
    { label: 'Terms and Conditions', href: '/pages/terms-and-conditions', isVisible: true },
    { label: 'Disclaimer', href: '/pages/disclaimer', isVisible: true },
  ];

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname, location.hash]);

  useEffect(() => {
    registerWebMcpTools();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let visitorId = '';
    try {
      visitorId = window.localStorage.getItem('ijtema_vid') || '';
      if (!visitorId) {
        visitorId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        window.localStorage.setItem('ijtema_vid', visitorId);
      }
    } catch {
      visitorId = `v-${Date.now()}`;
    }

    const sendBeat = (isPageView: boolean) => {
      if (document.visibilityState === 'hidden' && !isPageView) return;
      void publicApi
        .trackVisit({
          visitorId,
          path: location.pathname || '/',
          isPageView,
        })
        .catch(() => {});
    };

    sendBeat(true);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sendBeat(false);
    };
    const intervalId = window.setInterval(() => sendBeat(false), 60_000);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 30);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false);
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, mobileMenuOpen]);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/ijtema?q=${encodeURIComponent(trimmed)}` : '/ijtema');
  };

  const nextFontScale = () => {
    const order: FontScale[] = ['normal', 'large', 'xlarge'];
    const next = order[(order.indexOf(fontScale) + 1) % order.length];
    setFontScale(next);
  };

  const scaleBadge = fontScale === 'normal' ? 'A' : fontScale === 'large' ? 'A+' : 'A++';

  if (settings?.maintenanceMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAF9] p-6">
        <div className="max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
          <IjtemaLogo />
          <h1 className="mt-6 text-2xl font-bold text-[#064E3B]">Portal Under Maintenance</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            {settings.maintenanceMessage ||
              'Scheduled updates are underway. Please check back shortly.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-[#F8FAF9] text-[#111827]">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      <header
        className={`z-40 w-full max-w-full overflow-x-clip border-b transition-colors duration-200 ${
          isHome ? 'fixed left-0 right-0 top-0' : 'sticky top-0'
        } ${
          isTransparent
            ? 'border-transparent bg-transparent text-[#111827]'
            : 'border-[#E2E8F0] bg-white/90 text-[#111827] shadow-sm backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-[60px] max-w-[1280px] items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-6 md:h-[68px]">
          <Link to="/" className="inline-flex min-h-[44px] min-w-0 shrink-0 items-center">
            <IjtemaLogo compact />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 lg:flex"
          >
            {headerItems.map((item, idx) => {
              const baseClass = (isActive: boolean) =>
                `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-colors ${
                  isTransparent
                    ? isActive
                      ? 'bg-white/90 text-[#064E3B] shadow-sm'
                      : 'text-[#111827] hover:bg-white/75 hover:text-[#064E3B]'
                    : isActive
                      ? 'bg-[#E8F5EC] text-[#064E3B]'
                      : 'text-[#334155] hover:bg-[#F8FAF9] hover:text-[#111827]'
                }`;
              if (isExternalDestination(item)) {
                const openBlank = /^https?:/i.test(item.href);
                return (
                  <a
                    key={`${item.href}-${idx}`}
                    href={item.href}
                    target={openBlank ? '_blank' : undefined}
                    rel={openBlank ? 'noopener noreferrer' : undefined}
                    className={baseClass(false)}
                  >
                    {item.label}
                  </a>
                );
              }
              return (
                <NavLink
                  key={`${item.href}-${idx}`}
                  to={item.href}
                  end={item.href === '/'}
                  className={({ isActive }) => baseClass(isActive)}
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={nextFontScale}
              title={`Text size: ${scaleBadge}. Click to cycle Standard / Large / Extra Large`}
              aria-label={`Text size ${scaleBadge}. Activate to change text size.`}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2.5 text-sm font-bold transition-colors sm:px-3 ${
                isTransparent
                  ? 'border-[#CBD5E1]/90 bg-white/85 text-[#111827] backdrop-blur-sm hover:border-[#064E3B] hover:text-[#064E3B]'
                  : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#111827] hover:border-[#064E3B] hover:text-[#064E3B]'
              }`}
            >
              <Type
                className="h-4 w-4 shrink-0 text-[#064E3B]"
                aria-hidden="true"
              />
              <span>{scaleBadge}</span>
            </button>

            <div className="relative hidden md:block">
              <Globe
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#064E3B]"
                aria-hidden="true"
              />
              <label htmlFor="header-lang-select" className="sr-only">
                {t('common.language')}
              </label>
              <select
                id="header-lang-select"
                value={locale}
                onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                className={`min-h-[44px] appearance-none rounded-xl border pl-9 pr-8 text-sm font-semibold transition-colors focus:outline-none ${
                  isTransparent
                    ? 'border-[#CBD5E1]/90 bg-white/85 text-[#111827] backdrop-blur-sm hover:border-[#064E3B] focus:border-[#064E3B]'
                    : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#111827] hover:border-[#064E3B] focus:border-[#064E3B]'
                }`}
              >
                {SUPPORTED_LOCALES.map((code) => (
                  <option key={code} value={code} className="bg-white text-[#111827]">
                    {LOCALE_META[code].nativeName}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-label={t('nav.search')}
              aria-expanded={searchOpen}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap rounded-xl bg-[#064E3B] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#047857] sm:px-4"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="ml-1.5 hidden xl:inline">{t('nav.search')}</span>
            </button>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setMobileMenuOpen((prev) => !prev);
              }}
              aria-label={t('nav.menu')}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-sm font-semibold transition-colors sm:px-3 lg:hidden ${
                isTransparent
                  ? 'border-[#CBD5E1]/90 bg-white/85 text-[#111827] backdrop-blur-sm hover:border-[#064E3B]'
                  : 'border-[#CBD5E1] bg-white text-[#111827] hover:border-[#064E3B]'
              }`}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <MenuIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden min-[380px]:inline">{t('nav.menu')}</span>
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-[#E2E8F0] bg-[#F8FAF9] px-4 py-3">
            <form
              onSubmit={handleQuickSearch}
              className="mx-auto flex max-w-[1280px] flex-col gap-2 sm:flex-row"
              {...({
                toolname: 'quick_search_ijtema',
                tooldescription: 'Search Tablighi Jamaat Ijtema listings by city, state, or gathering name.',
              } as Record<string, string>)}
            >
              <label htmlFor="header-search-input" className="sr-only">
                {t('filters.searchLabel')}
              </label>
              <input
                ref={searchInputRef}
                id="header-search-input"
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={t('filters.searchPlaceholder')}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm text-[#111827]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#047857] sm:flex-none"
                >
                  {t('filters.searchBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        )}

      </header>

      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation menu"
          className="fixed inset-x-0 bottom-[62px] top-[60px] z-50 overflow-y-auto border-t border-[#E2E8F0] bg-[#F8FAF9] px-4 pb-8 pt-4 shadow-lg md:bottom-0 md:top-[69px] lg:hidden"
        >
          {/* Large 1-Tap Language & Text Size Controls First for Clear Accessibility */}
          <div className="mb-4 space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-4">
            <div>
              <p className="mb-2 text-sm font-bold text-[#111827]">Text Size</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'normal', label: 'A Normal' },
                    { id: 'large', label: 'A+ Large' },
                    { id: 'xlarge', label: 'A++ Max' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={fontScale === opt.id}
                    onClick={() => setFontScale(opt.id)}
                    className={`min-h-[48px] whitespace-nowrap rounded-xl border px-2 text-sm font-bold ${
                      fontScale === opt.id
                        ? 'border-[#064E3B] bg-[#064E3B] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#111827]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-[#111827]">{t('common.language')}</p>
              <div className="grid grid-cols-2 gap-2">
                {SUPPORTED_LOCALES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={locale === code}
                    onClick={() => setLocale(code)}
                    className={`min-h-[48px] rounded-xl border px-3 text-sm font-bold ${
                      locale === code
                        ? 'border-[#064E3B] bg-[#064E3B] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#111827]'
                    }`}
                  >
                    {LOCALE_META[code].nativeName}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {headerItems.map((item, idx) => {
              const drawerClass = (isActive: boolean) =>
                `flex min-h-[52px] items-center rounded-2xl border px-3.5 text-sm font-semibold transition-transform active:scale-[0.98] sm:text-base ${
                  isActive
                    ? 'border-[#064E3B]/30 bg-[#E8F5EC] text-[#064E3B]'
                    : 'border-[#CBD5E1]/80 bg-white text-[#111827] hover:bg-[#F8FAF9]'
                }`;
              if (isExternalDestination(item)) {
                const openBlank = /^https?:/i.test(item.href);
                return (
                  <a
                    key={`${item.href}-${idx}`}
                    href={item.href}
                    target={openBlank ? '_blank' : undefined}
                    rel={openBlank ? 'noopener noreferrer' : undefined}
                    className={drawerClass(false)}
                  >
                    {item.label}
                  </a>
                );
              }
              return (
                <NavLink
                  key={`${item.href}-${idx}`}
                  to={item.href}
                  end={item.href === '/'}
                  className={({ isActive }) => drawerClass(isActive)}
                >
                  {item.label}
                </NavLink>
              );
            })}
            <Link
              to="/states"
              className="flex min-h-[52px] items-center rounded-2xl border border-[#CBD5E1]/80 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-transform active:scale-[0.98] hover:bg-[#F8FAF9] sm:text-base"
            >
              States
            </Link>
            <Link
              to="/guidelines"
              className="flex min-h-[52px] items-center rounded-2xl border border-[#CBD5E1]/80 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-transform active:scale-[0.98] hover:bg-[#F8FAF9] sm:text-base"
            >
              Guidelines
            </Link>
            <Link
              to="/gallery"
              className="flex min-h-[52px] items-center rounded-2xl border border-[#CBD5E1]/80 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-transform active:scale-[0.98] hover:bg-[#F8FAF9] sm:text-base"
            >
              Gallery
            </Link>
            <Link
              to="/faqs"
              className="flex min-h-[52px] items-center rounded-2xl border border-[#CBD5E1]/80 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-transform active:scale-[0.98] hover:bg-[#F8FAF9] sm:text-base"
            >
              FAQs
            </Link>
            <Link
              to="/volunteer"
              className="flex min-h-[52px] items-center rounded-2xl border border-[#064E3B]/30 bg-[#E8F5EC] px-3.5 text-sm font-semibold text-[#064E3B] transition-transform active:scale-[0.98] hover:bg-[#064E3B] hover:text-white sm:text-base"
            >
              Volunteer
            </Link>
          </div>
        </nav>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>

      <footer className="relative overflow-hidden bg-[#041F17] pb-24 text-white md:pb-0">
        {/* Subtle Background Wordmark Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-8 z-0 flex select-none justify-center overflow-hidden"
        >
          <span className="whitespace-nowrap text-[clamp(4rem,14vw,11rem)] font-extrabold leading-none tracking-tight text-white/[0.035]">
            {settings?.siteName || 'Ijtema India'}
          </span>
        </div>

        <div className="relative z-10 mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:py-14">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            {/* Brand Column + Info + Social / Quick Action Circles */}
            <div className="space-y-4 md:col-span-5">
              <Link to="/" className="inline-flex min-h-[44px] items-center">
                <IjtemaLogo inverted />
              </Link>

              <p className="max-w-sm text-sm leading-relaxed text-[#E8F5EC]/85">
                {settings?.footerDescription ||
                  'Centralized public information portal for upcoming, ongoing, and completed Ijtema gatherings across India.'}
              </p>

              <div className="space-y-1 text-sm text-[#E8F5EC]/85">
                <p>{settings?.address || 'Ijtema India Information Desk, New Delhi, India'}</p>
                <p>
                  <a
                    href={`tel:${(settings?.contactPhone || '+917069182990').replace(/\s+/g, '')}`}
                    className="hover:text-[#D8B979] hover:underline"
                  >
                    {settings?.contactPhone || '+91 70691 82990'}
                  </a>
                </p>
                <p>
                  <a
                    href={`mailto:${settings?.contactEmail || 'info@ijtema.in'}`}
                    className="hover:text-[#D8B979] hover:underline"
                  >
                    {settings?.contactEmail || 'info@ijtema.in'}
                  </a>
                </p>
              </div>

              {/* Circular Icon Shortcuts + Language Switcher */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Link
                  to="/calendar"
                  aria-label="Ijtema Calendar"
                  title="Ijtema Calendar"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#D8B979] text-[#052E23] transition-colors hover:bg-[#C9A96E]"
                >
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </Link>

                {settings?.socialLinks?.youtube && (
                  <a
                    href={settings.socialLinks.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube"
                    title="YouTube"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors hover:border-[#D8B979] hover:bg-[#D8B979] hover:text-[#052E23]"
                  >
                    <Youtube className="h-5 w-5" aria-hidden="true" />
                  </a>
                )}

                {settings?.socialLinks?.whatsapp && (
                  <a
                    href={settings.socialLinks.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    title="WhatsApp"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors hover:border-[#D8B979] hover:bg-[#D8B979] hover:text-[#052E23]"
                  >
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  </a>
                )}

                {settings?.socialLinks?.telegram && (
                  <a
                    href={settings.socialLinks.telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Telegram"
                    title="Telegram"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors hover:border-[#D8B979] hover:bg-[#D8B979] hover:text-[#052E23]"
                  >
                    <Send className="h-5 w-5" aria-hidden="true" />
                  </a>
                )}

                <Link
                  to="/states"
                  aria-label="Browse by State"
                  title="Browse by State"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors hover:border-[#D8B979] hover:bg-[#D8B979] hover:text-[#052E23]"
                >
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </Link>

                <Link
                  to="/contact"
                  aria-label="Contact Desk"
                  title="Contact Desk"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors hover:border-[#D8B979] hover:bg-[#D8B979] hover:text-[#052E23]"
                >
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right Navigation Columns with Gold Accent Underlines */}
            <div className="md:col-span-3 md:col-start-7">
              <h2 className="text-sm font-bold text-white">Directory</h2>
              <div className="mt-2.5 h-[2px] w-10 bg-[#D8B979]" aria-hidden="true" />
              <ul className="mt-4 space-y-1 text-sm">
                {footerQuick.map((item, idx) => (
                  <li key={`${item.href}-${idx}`}>
                    {isExternalDestination(item) ? (
                      <a
                        href={item.href}
                        target={/^https?:/i.test(item.href) ? '_blank' : undefined}
                        rel={/^https?:/i.test(item.href) ? 'noopener noreferrer' : undefined}
                        className="inline-flex min-h-[44px] items-center text-[#E8F5EC]/90 transition-colors hover:text-[#D8B979]"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        to={item.href}
                        className="inline-flex min-h-[44px] items-center text-[#E8F5EC]/90 transition-colors hover:text-[#D8B979]"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3">
              <h2 className="text-sm font-bold text-white">Quick Links</h2>
              <div className="mt-2.5 h-[2px] w-10 bg-[#D8B979]" aria-hidden="true" />
              <ul className="mt-4 space-y-1 text-sm">
                {footerLegal.map((item, idx) => (
                  <li key={`${item.href}-${idx}`}>
                    {isExternalDestination(item) ? (
                      <a
                        href={item.href}
                        target={/^https?:/i.test(item.href) ? '_blank' : undefined}
                        rel={/^https?:/i.test(item.href) ? 'noopener noreferrer' : undefined}
                        className="inline-flex min-h-[44px] items-center text-[#E8F5EC]/90 transition-colors hover:text-[#D8B979]"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        to={item.href}
                        className="inline-flex min-h-[44px] items-center text-[#E8F5EC]/90 transition-colors hover:text-[#D8B979]"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>

              <div className="mt-4 max-w-[220px]">
                <label
                  htmlFor="footer-lang-select"
                  className="mb-1.5 block text-xs font-semibold text-[#E8F5EC]/80"
                >
                  {t('common.language')}
                </label>
                <div className="relative">
                  <Globe
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D8B979]"
                    aria-hidden="true"
                  />
                  <select
                    id="footer-lang-select"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                    className="min-h-[44px] w-full appearance-none rounded-xl border border-white/20 bg-[#052E23] pl-9 pr-8 text-sm font-semibold text-white focus:border-[#D8B979] focus:outline-none"
                  >
                    {SUPPORTED_LOCALES.map((code) => (
                      <option key={code} value={code}>
                        {LOCALE_META[code].nativeName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E8F5EC]"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 bg-[#031812] px-4 py-4 text-center text-xs text-[#E8F5EC]/90 sm:px-6">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            <p>
              Copyright © {new Date().getFullYear()}{' '}
              <span className="font-semibold text-[#D8B979]">
                {settings?.siteName || 'Ijtema India'}
              </span>
              .{' '}
              {(settings?.copyrightText || t('common.allRights')).replace(
                new RegExp(`^${settings?.siteName || 'Ijtema India'}\\.?\\s*`, 'i'),
                '',
              ) || t('common.allRights')}
            </p>
            <span className="hidden text-white/30 sm:inline" aria-hidden="true">
              |
            </span>
            <p>{t('common.istNote')}</p>
            <span className="hidden text-white/30 sm:inline" aria-hidden="true">
              |
            </span>
            <p>
              {(() => {
                const creditText =
                  settings?.developerCredit?.trim() ||
                  'Developed and managed by SpaceOn Technology';
                const match = creditText.match(/^(.*?)(SpaceOn Technology)(.*)$/i);
                if (!match) return creditText;
                return (
                  <>
                    {match[1]}
                    <span className="font-semibold text-[#D8B979]">{match[2]}</span>
                    {match[3]}
                  </>
                );
              })()}
            </p>
          </div>
        </div>
      </footer>

      {/* Sticky Mobile Bottom Navigation (Native App Tab Bar) */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2E8F0] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-transform active:scale-95 ${
                isActive ? 'font-bold text-[#064E3B]' : 'font-semibold text-[#475569]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-3.5 py-1 transition-colors ${
                    isActive ? 'bg-[#E8F5EC] text-[#064E3B]' : 'text-[#475569]'
                  }`}
                >
                  <Home className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{t('nav.home')}</span>
              </>
            )}
          </NavLink>
          <NavLink
            to="/ijtema"
            className={({ isActive }) =>
              `flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-transform active:scale-95 ${
                isActive ? 'font-bold text-[#064E3B]' : 'font-semibold text-[#475569]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-3.5 py-1 transition-colors ${
                    isActive ? 'bg-[#E8F5EC] text-[#064E3B]' : 'text-[#475569]'
                  }`}
                >
                  <Compass className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{t('nav.ijtema')}</span>
              </>
            )}
          </NavLink>
          <NavLink
            to="/calendar"
            className={({ isActive }) =>
              `flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-transform active:scale-95 ${
                isActive ? 'font-bold text-[#064E3B]' : 'font-semibold text-[#475569]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-3.5 py-1 transition-colors ${
                    isActive ? 'bg-[#E8F5EC] text-[#064E3B]' : 'text-[#475569]'
                  }`}
                >
                  <Calendar className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{t('nav.calendar')}</span>
              </>
            )}
          </NavLink>
          <NavLink
            to="/announcements"
            className={({ isActive }) =>
              `flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-transform active:scale-95 ${
                isActive ? 'font-bold text-[#064E3B]' : 'font-semibold text-[#475569]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-3.5 py-1 transition-colors ${
                    isActive ? 'bg-[#E8F5EC] text-[#064E3B]' : 'text-[#475569]'
                  }`}
                >
                  <Bell className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{t('nav.updates')}</span>
              </>
            )}
          </NavLink>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              setSearchOpen(false);
              setMobileMenuOpen((prev) => !prev);
            }}
            className={`flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-transform active:scale-95 ${
              mobileMenuOpen ? 'font-bold text-[#064E3B]' : 'font-semibold text-[#475569]'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-full px-3.5 py-1 transition-colors ${
                mobileMenuOpen ? 'bg-[#E8F5EC] text-[#064E3B]' : 'text-[#475569]'
              }`}
            >
              {mobileMenuOpen ? (
                <X className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              ) : (
                <MoreHorizontal className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              )}
            </span>
            <span className="max-w-full truncate">{mobileMenuOpen ? 'Close' : t('nav.more')}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
