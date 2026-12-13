import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  HelpCircle,
  Map as MapIcon,
  MapPin,
  MinusCircle,
  PlusCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../services/api';
import { buildEventPath } from '../utils/calendar';
import { usePageSeo } from '../utils/seo';
import { AnnouncementPopup } from '../components/AnnouncementPopup';
import { BlogCard } from '../components/BlogCard';
import { EventFilters, type FilterValues } from '../components/EventFilters';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';

export function HomePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterValues>({
    q: '',
    state: '',
    district: '',
    status: 'all',
  });

  const homeQuery = useQuery({
    queryKey: ['public-home'],
    queryFn: () => publicApi.getHome(),
    refetchInterval: 60_000,
  });

  const faqsQuery = useQuery({
    queryKey: ['public-faqs'],
    queryFn: () => publicApi.getFaqs(),
    staleTime: 120_000,
  });

  const data = homeQuery.data?.data;
  const states = data?.states ?? [];
  const ongoingEvents = data?.ongoingEvents ?? [];
  const upcomingEvents = data?.upcomingEvents ?? [];
  const announcements = data?.announcements ?? [];
  const blogs = data?.blogs ?? [];
  const faqs = faqsQuery.data?.data ?? [];
  const settings = data?.settings;

  const homeJsonLd = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ijtema.in';
    const contactEmail = settings?.contactEmail || 'info@ijtema.in';
    const contactPhone = settings?.contactPhone || '+91-70691-82990';
    const sameAs = Array.from(
      new Set(
        [
          settings?.socialLinks?.youtube,
          settings?.socialLinks?.whatsapp,
          settings?.socialLinks?.telegram,
          'https://github.com/Spaceontechnology/Ijtema',
        ].filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u))),
      ),
    );

    const orgNode = {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: settings?.siteName || 'Ijtema India',
      url: origin,
      logo: `${origin}/icons/logo-mark.png`,
      email: contactEmail,
      telephone: contactPhone,
      address: {
        '@type': 'PostalAddress',
        streetAddress: settings?.address || 'Ijtema India Information Desk, New Delhi, India',
        addressLocality: 'New Delhi',
        addressRegion: 'Delhi',
        postalCode: '110002',
        addressCountry: 'IN',
      },
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: contactPhone,
        email: contactEmail,
        contactType: 'customer support',
        areaServed: 'IN',
        availableLanguage: ['en', 'hi', 'gu', 'ur'],
      },
      sameAs,
    };

    const graph: Array<Record<string, unknown>> = [
      orgNode,
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: 'Ijtema India - Tablighi Jamaat Ijtema Information Portal',
        url: origin,
        publisher: { '@id': `${origin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/ijtema?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Service',
        name: 'All India Tablighi Jamaat Ijtema Schedule & Venue Directory',
        serviceType: 'Community Event Information Portal',
        provider: { '@id': `${origin}/#organization` },
        areaServed: { '@type': 'Country', name: 'India' },
        url: origin,
      },
      {
        '@type': 'CollectionPage',
        name: 'Tablighi Jamaat Ijtema India 2026',
        url: `${origin}/`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: origin }],
      },
    ];

    for (const ev of [...ongoingEvents, ...upcomingEvents].slice(0, 6)) {
      graph.push({
        '@type': 'Event',
        name: ev.title,
        description: ev.summary,
        startDate: ev.startDateTime,
        endDate: ev.endDateTime,
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: {
          '@type': 'Place',
          name: ev.venueName,
          address: {
            '@type': 'PostalAddress',
            streetAddress: ev.venueAddress,
            addressCountry: 'IN',
          },
        },
      });
    }

    for (const post of blogs.slice(0, 3)) {
      graph.push({
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        datePublished: post.publishedAt || post.createdAt,
        author: { '@type': 'Person', name: post.authorName || 'Ijtema India Desk' },
      });
    }

    if (faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.slice(0, 10).map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      });
    }

    return { '@context': 'https://schema.org', '@graph': graph };
  }, [settings, ongoingEvents, upcomingEvents, blogs, faqs]);

  usePageSeo({
    title: 'Tablighi Jamaat Ijtema India 2026 | All India Ijtema Dates, Schedule & Venues',
    description:
      'Find verified Tablighi Jamaat Ijtema dates across India, live bayaan and dua IST schedules, state and district ijtema venues, mashwara updates, and attendee travel guidance.',
    canonicalPath: '/',
    jsonLd: homeJsonLd,
  });
  const sectionsMap = new Map((data?.sections ?? []).map((s) => [s.key, s]));

  const isVisible = (key: string) => sectionsMap.get(key)?.isVisible ?? true;
  const heroSection = sectionsMap.get('hero');
  const activeFaqId = openFaqId ?? faqs[0]?._id ?? null;
  const isEnglish = i18n.language === 'en';

  const handleFilterSubmit = () => {
    const qs = new URLSearchParams();
    if (filters.q.trim()) qs.set('q', filters.q.trim());
    if (filters.state) qs.set('state', filters.state);
    if (filters.district) qs.set('district', filters.district);
    if (filters.status && filters.status !== 'all') qs.set('status', filters.status);
    navigate(qs.toString() ? `/ijtema?${qs.toString()}` : '/ijtema');
  };

  const handleClear = () => {
    setFilters({ q: '', state: '', district: '', status: 'all' });
  };

  const prioritizedStates = [...states].sort((a, b) => {
    const aScore = (a.ongoingCount ?? 0) * 10 + (a.upcomingCount ?? 0);
    const bScore = (b.ongoingCount ?? 0) * 10 + (b.upcomingCount ?? 0);
    if (bScore !== aScore) return bScore - aScore;
    return a.name.localeCompare(b.name);
  });

  const activeStates = prioritizedStates.filter(
    (s) => (s.ongoingCount ?? 0) + (s.upcomingCount ?? 0) > 0,
  );

  const quickAccessLinks = [
    {
      to: '/calendar',
      title: t('quick.calendarTitle'),
      desc: t('quick.calendarDesc'),
      Icon: Calendar,
    },
    {
      to: '/states',
      title: t('quick.statesTitle'),
      desc: t('quick.statesDesc'),
      Icon: MapIcon,
    },
    {
      to: '/districts',
      title: t('quick.districtsTitle'),
      desc: t('quick.districtsDesc'),
      Icon: MapPin,
    },
    {
      to: '/announcements',
      title: t('quick.announcementsTitle'),
      desc: t('quick.announcementsDesc'),
      Icon: Bell,
    },
    {
      to: '/guidelines',
      title: t('quick.guidelinesTitle'),
      desc: t('quick.guidelinesDesc'),
      Icon: BookOpen,
    },
    {
      to: '/contact',
      title: t('quick.contactTitle'),
      desc: t('quick.contactDesc'),
      Icon: HelpCircle,
    },
  ];

  return (
    <div>
      {/* Atmospheric Architectural Hero + Contained Search Card */}
      {isVisible('hero') ? (
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#E5EAEF] pb-4 pt-[66px] text-[#111827] sm:min-h-[720px] sm:pb-12 sm:pt-36 md:border-b md:border-[#CBD5E1]/70 lg:min-h-[820px] lg:pt-44">
          <picture className="pointer-events-none absolute inset-0 h-full w-full">
            <source
              media="(min-width: 768px)"
              srcSet="/images/hero-desktop.webp"
              type="image/webp"
            />
            <source media="(min-width: 768px)" srcSet="/images/hero-desktop.jpg" />
            <source srcSet="/images/hero-mobile.webp" type="image/webp" />
            <img
              src="/images/hero-mobile.jpg"
              alt=""
              width={1080}
              height={1920}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-bottom md:object-center"
            />
          </picture>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F8FAF9]/55 via-transparent to-transparent md:to-[#041F17]/25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#F8FAF9] via-[#F8FAF9]/85 to-transparent md:hidden"
          />

          <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-between px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              {ongoingEvents.length > 0 && (
                <div className="mb-2.5 sm:mb-5">
                  <Link
                    to={buildEventPath(ongoingEvents[0])}
                    className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white/95 px-3 py-1.5 text-xs font-bold text-[#111827] shadow-sm hover:border-[#064E3B] sm:gap-2.5 sm:px-4 sm:text-sm"
                  >
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-bold text-[#B91C1C] sm:text-xs">
                      <span className="h-2 w-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                      <span>{t('cards.liveNow')}</span>
                    </span>
                    <span className="truncate">{ongoingEvents[0].title}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
                  </Link>
                </div>
              )}

              <h1 className="text-2xl font-bold leading-[1.15] tracking-tight text-[#0F172A] sm:text-5xl lg:text-[3.25rem]">
                {isEnglish ? (
                  heroSection?.title && heroSection.title !== 'Find Ijtema Across India' ? (
                    heroSection.title
                  ) : (
                    <>
                      Find Ijtema <span className="text-[#064E3B]">Across India</span>
                    </>
                  )
                ) : (
                  t('hero.title')
                )}
              </h1>

              <p className="mx-auto mt-2 max-w-2xl text-sm font-medium leading-snug text-[#1E293B] sm:mt-4 sm:text-lg sm:leading-relaxed">
                {isEnglish && heroSection?.subtitle ? heroSection.subtitle : t('hero.description')}
              </p>

              <div className="mt-3.5 grid grid-cols-2 gap-2 sm:mt-6 sm:flex sm:flex-row sm:items-center sm:justify-center sm:gap-3">
                <Link
                  to="/ijtema"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#064E3B] px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#047857] sm:min-h-[52px] sm:w-auto sm:gap-3 sm:px-5 sm:text-base"
                >
                  <span className="truncate">{t('hero.primaryCta')}</span>
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D8B979] text-[#052E23] sm:h-8 sm:w-8">
                    <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  </span>
                </Link>
                <Link
                  to="/calendar"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#064E3B]/30 bg-white/90 px-3 text-sm font-semibold text-[#064E3B] shadow-sm transition-colors hover:border-[#064E3B] hover:bg-white sm:min-h-[52px] sm:w-auto sm:gap-2 sm:px-5 sm:text-base"
                >
                  <Calendar className="h-4 w-4 shrink-0 text-[#064E3B] sm:h-5 sm:w-5" aria-hidden="true" />
                  <span className="truncate">{t('hero.calendarCta')}</span>
                </Link>
              </div>
            </div>

            {isVisible('search_filters') && (
              <div className="mx-auto mt-4 w-full max-w-[1160px] rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-left text-[#111827] shadow-[0_10px_30px_-8px_rgba(6,78,59,0.12)] sm:mt-14 sm:p-7 lg:mt-16">
                <h2 className="mb-2.5 text-base font-bold text-[#111827] sm:mb-4 sm:text-lg">
                  {t('filters.panelTitle')}
                </h2>

                <EventFilters
                  variant="hero"
                  values={filters}
                  states={states}
                  onChange={setFilters}
                  onSubmit={handleFilterSubmit}
                  onClear={handleClear}
                />

                {activeStates.length > 0 && (
                  <div className="mt-4 hidden flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-4 sm:flex">
                    <span className="text-sm font-bold text-[#334155]">
                      {t('filters.quickStatesLabel')}
                    </span>
                    {activeStates.slice(0, 6).map((st) => {
                      const totalActive = (st.ongoingCount ?? 0) + (st.upcomingCount ?? 0);
                      return (
                        <Link
                          key={st._id}
                          to={`/states/${st.slug}`}
                          className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm font-semibold text-[#111827] hover:border-[#064E3B] hover:bg-[#E8F5EC] hover:text-[#064E3B]"
                        >
                          <span>{st.name}</span>
                          <span className="rounded-md bg-[#E8F5EC] px-2 py-0.5 text-xs font-bold text-[#064E3B]">
                            {totalActive}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      ) : (
        <div className="h-[68px]" aria-hidden="true" />
      )}

      {(homeQuery.isLoading || homeQuery.isError) && (
        <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
          {homeQuery.isLoading && <LoadingState />}
          {homeQuery.isError && (
            <ErrorState
              message={(homeQuery.error as Error)?.message}
              onRetry={() => void homeQuery.refetch()}
            />
          )}
        </div>
      )}

      {data && (
        <>
          {isVisible('announcements') && announcements.length > 0 && (
            <AnnouncementPopup announcements={announcements} />
          )}

          {/* Band 1: Live Ongoing Spotlight (#F8FAF9 Soft Off-White) */}
          {isVisible('ongoing') && ongoingEvents.length > 0 && (
            <div className="bg-[#F8FAF9] py-8 sm:py-10">
              <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
                <section aria-labelledby="home-ongoing-heading" className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2
                          id="home-ongoing-heading"
                          className="text-2xl font-bold text-[#111827] sm:text-[1.75rem]"
                        >
                          {isEnglish && sectionsMap.get('ongoing')?.title
                            ? sectionsMap.get('ongoing')?.title
                            : t('sections.ongoing')}
                        </h2>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-[#B91C1C]">
                          <span className="h-2 w-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                          <span>{t('cards.liveNow')}</span>
                        </span>
                      </div>
                      <p className="mt-1 text-base text-[#334155]">
                        {t('sections.ongoingDesc')}
                      </p>
                    </div>
                    <Link
                      to="/ijtema?status=ongoing"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-bold text-[#064E3B] hover:border-[#064E3B]"
                    >
                      <span>{t('sections.viewAllOngoing')}</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  <div
                    className={
                      ongoingEvents.length === 1
                        ? 'grid grid-cols-1'
                        : 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
                    }
                  >
                    {ongoingEvents.map((ev) => (
                      <OngoingIjtemaCard
                        key={ev._id}
                        event={ev}
                        layout={ongoingEvents.length === 1 ? 'spotlight' : 'vertical'}
                      />
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Band 2: Upcoming Gatherings (Crisp White Surface #FFFFFF) */}
          {isVisible('upcoming') && (
            <section
              aria-labelledby="home-upcoming-heading"
              className={`${
                ongoingEvents.length > 0 ? 'border-y' : 'border-b'
              } border-[#E2E8F0] bg-white py-9 sm:py-12`}
            >
              <div className="mx-auto max-w-[1280px] space-y-5 px-4 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2
                      id="home-upcoming-heading"
                      className="text-2xl font-bold text-[#111827] sm:text-[1.75rem]"
                    >
                      {isEnglish && sectionsMap.get('upcoming')?.title
                        ? sectionsMap.get('upcoming')?.title
                        : t('sections.upcoming')}
                    </h2>
                    <p className="mt-1 text-base text-[#334155]">
                      {t('sections.upcomingDesc')}
                    </p>
                  </div>
                  <Link
                    to="/ijtema?status=upcoming"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-4 text-sm font-bold text-[#064E3B] hover:border-[#064E3B] hover:bg-white"
                  >
                    <span>{t('sections.viewAllUpcoming')}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                {upcomingEvents.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {upcomingEvents.slice(0, 3).map((ev) => (
                      <UpcomingIjtemaCard
                        key={ev._id}
                        event={ev}
                        highlighted={Boolean(ev.isFeatured)}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title={t('sections.noUpcoming')}
                    description={t('sections.noOngoing')}
                    actionLabel={t('hero.primaryCta')}
                    onAction={() => navigate('/ijtema?status=completed')}
                  />
                )}
              </div>
            </section>
          )}

          {/* Band 3: Quick Access Directory (Asymmetric Editorial Split, Soft Sage #E8F5EC/70) */}
          {isVisible('quick_access') && (
            <section
              aria-labelledby="home-quick-heading"
              className="border-b border-[#D1E7D8] bg-[#E8F5EC]/70 py-9 sm:py-12"
            >
              <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-8">
                <div className="lg:col-span-4">
                  <h2 id="home-quick-heading" className="text-2xl font-bold text-[#111827] sm:text-[1.75rem]">
                    {t('sections.quickAccess')}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#334155] sm:text-base">
                    {t('sections.browseStates')}, {t('nav.calendar').toLowerCase()}, {t('nav.announcements').toLowerCase()}, and travel preparation notes in one place.
                  </p>
                  <Link
                    to="/states"
                    className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#064E3B]/25 bg-white px-4 text-sm font-bold text-[#064E3B] hover:border-[#064E3B]"
                  >
                    <span>{t('sections.browseStates')}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:col-span-8">
                  {quickAccessLinks.map(({ to, title, desc, Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      className="flex min-h-[104px] flex-col items-start justify-between gap-2.5 rounded-2xl border border-[#CBD5E1]/90 bg-white p-3.5 shadow-sm transition-[colors,transform] active:scale-[0.98] hover:border-[#064E3B] sm:min-h-[76px] sm:flex-row sm:items-center sm:gap-3 sm:p-4"
                    >
                      <span className="flex w-full min-w-0 flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5EC] text-[#064E3B] sm:h-12 sm:w-12">
                          <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                        </span>
                        <span className="w-full min-w-0">
                          <span className="block truncate text-sm font-bold text-[#111827] sm:text-base">
                            {title}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-[#475569] sm:mt-0 sm:text-sm">
                            {desc}
                          </span>
                        </span>
                      </span>
                      <ChevronRight className="hidden h-5 w-5 shrink-0 text-[#475569] sm:block" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Band 4: Helpful Guides & Blog Cards (Crisp Editorial White #FFFFFF) */}
          {isVisible('blogs') && blogs.length > 0 && (
            <section
              aria-labelledby="home-blog-heading"
              className="border-b border-[#E2E8F0] bg-white py-9 sm:py-12"
            >
              <div className="mx-auto max-w-[1280px] space-y-5 px-4 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 id="home-blog-heading" className="text-2xl font-bold text-[#111827] sm:text-[1.75rem]">
                      {t('sections.blogTitle')}
                    </h2>
                    <p className="mt-1 text-sm text-[#475569] sm:text-base">{t('sections.blogDesc')}</p>
                  </div>
                  <Link
                    to="/blog"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-4 text-sm font-bold text-[#064E3B] hover:border-[#064E3B] hover:bg-white"
                  >
                    <span>{t('sections.viewAllBlogs')}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {blogs.slice(0, 3).map((post) => (
                    <BlogCard key={post._id} post={post} />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Band 5: Split Photo + Accordion FAQ Section (#F3F7F4 Soft Mist leading into Footer) */}
          {faqs.length > 0 && (
            <section
              aria-labelledby="home-faq-heading"
              className="bg-[#F3F7F4] py-10 sm:py-14"
            >
              <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:items-stretch lg:gap-8">
                <div className="flex flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white">
                  <div className="relative aspect-[16/10] w-full overflow-hidden lg:aspect-auto lg:min-h-[240px] lg:flex-1">
                    <picture className="block h-full w-full">
                      <source srcSet="/images/faq-ijtema.webp" type="image/webp" />
                      <img
                        src="/images/faq-ijtema.jpg"
                        alt=""
                        width={1024}
                        height={682}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-[85%_center] lg:absolute lg:inset-0"
                      />
                    </picture>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 bg-[#052E23] p-4 text-white sm:p-5">
                    <span className="text-sm font-medium text-[#E8F5EC]">
                      {t('common.istNote')}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to="/faqs"
                        className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl bg-[#D8B979] px-4 text-sm font-bold text-[#052E23] hover:bg-[#C9A96E]"
                      >
                        {t('sections.allFaqs')}
                      </Link>
                      <Link
                        to="/contact"
                        className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl border border-white/25 bg-[#064E3B] px-4 text-sm font-semibold text-white hover:border-white"
                      >
                        {t('sections.askQuestion')}
                      </Link>
                      <Link
                        to="/volunteer"
                        className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl border border-[#D8B979]/60 bg-[#052E23] px-4 text-sm font-semibold text-[#D8B979] hover:border-[#D8B979] hover:bg-[#D8B979] hover:text-[#052E23]"
                      >
                        Become a Volunteer
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col">
                  <h2
                    id="home-faq-heading"
                    className="text-3xl tracking-tight text-[#111827] sm:text-4xl"
                  >
                    {isEnglish ? (
                      <>
                        <span className="font-medium text-[#475569]">Frequently </span>
                        <span className="font-bold text-[#111827]">Asked Questions</span>
                      </>
                    ) : (
                      <span className="font-bold text-[#111827]">{t('sections.faqTitle')}</span>
                    )}
                  </h2>
                  <p className="mt-2.5 max-w-xl text-base leading-relaxed text-[#475569]">
                    {t('sections.faqDesc')}
                  </p>

                  <div className="mt-6 space-y-3">
                    {faqs.slice(0, 5).map((faq) => {
                      const isOpen = activeFaqId === faq._id;
                      return (
                        <div
                          key={faq._id}
                          className={`rounded-2xl border transition-colors ${
                            isOpen
                              ? 'border-[#052E23] bg-[#052E23] text-white'
                              : 'border-[#CBD5E1] bg-white hover:border-[#064E3B]/45'
                          }`}
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenFaqId(isOpen ? null : faq._id)}
                            className={`flex min-h-[58px] w-full items-center gap-3.5 p-5 text-left text-base font-bold ${
                              isOpen ? 'text-[#D8B979]' : 'text-[#111827]'
                            }`}
                          >
                            {isOpen ? (
                              <MinusCircle
                                className="h-5 w-5 shrink-0 text-[#D8B979]"
                                aria-hidden="true"
                              />
                            ) : (
                              <PlusCircle
                                className="h-5 w-5 shrink-0 text-[#475569]"
                                aria-hidden="true"
                              />
                            )}
                            <span>{faq.question}</span>
                          </button>
                          {isOpen && (
                            <div className="pb-5 pe-5 ps-[54px] text-sm leading-relaxed text-[#E8F5EC] sm:text-base">
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
