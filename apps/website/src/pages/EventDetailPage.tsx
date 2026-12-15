import { useQuery } from '@tanstack/react-query';
import {
  CalendarPlus,
  ChevronRight,
  Download,
  MapPin,
  Navigation,
  Phone,
  Printer,
  QrCode,
  Share2,
  Train,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { AnnouncementDTO } from '@ijtema/shared';
import { publicApi } from '../services/api';
import { AnnouncementBanner } from '../components/AnnouncementBanner';
import { useLiveEventStatus } from '../components/EventCountdown';
import { EventProgress } from '../components/EventProgress';
import { EventStatus } from '../components/EventStatus';
import { ProgrammeTimeline, type ProgrammeLangMode } from '../components/ProgrammeTimeline';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import {
  buildDirectionsUrl,
  downloadIcsFile,
  shareEvent,
} from '../utils/calendar';
import { usePageSeo } from '../utils/seo';

const VISIBLE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'programme', label: 'Programme' },
  { id: 'location', label: 'Location' },
  { id: 'facilities', label: 'Facilities' },
  { id: 'updates', label: 'Updates & Downloads' },
  { id: 'contact', label: 'Contact' },
] as const;

type TabId =
  | (typeof VISIBLE_TABS)[number]['id']
  | 'guidelines'
  | 'announcements'
  | 'downloads';

export function EventDetailPage() {
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as TabId | null;

  const normalizeTab = (t: TabId | null): (typeof VISIBLE_TABS)[number]['id'] => {
    if (!t) return 'overview';
    if (t === 'guidelines') return 'overview';
    if (t === 'announcements' || t === 'downloads') return 'updates';
    if (VISIBLE_TABS.some((vt) => vt.id === t)) return t as (typeof VISIBLE_TABS)[number]['id'];
    return 'overview';
  };

  const activeTab = normalizeTab(rawTab);

  const [showMapEmbed, setShowMapEmbed] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');

  const eventQuery = useQuery({
    queryKey: ['public-event', slug],
    queryFn: () => publicApi.getEventBySlug(slug),
    enabled: Boolean(slug),
    refetchInterval: 60_000,
  });

  const event = eventQuery.data?.data;

  const eventJsonLd = useMemo(() => {
    if (!event) return undefined;
    const stName = typeof event.state === 'object' ? event.state.name : '';
    const dtName = typeof event.district === 'object' ? event.district.name : '';
    return {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: event.title,
      description: event.seo?.metaDescription || event.summary,
      startDate: event.startDateTime,
      endDate: event.endDateTime,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus:
        event.overrideStatus === 'cancelled'
          ? 'https://schema.org/EventCancelled'
          : event.overrideStatus === 'postponed'
            ? 'https://schema.org/EventPostponed'
            : 'https://schema.org/EventScheduled',
      organizer: {
        '@type': 'Organization',
        name: event.organizerName || 'Tablighi Jamaat Local Mashwara Desk',
      },
      location: {
        '@type': 'Place',
        name: event.venueName,
        address: {
          '@type': 'PostalAddress',
          streetAddress: event.venueAddress,
          addressLocality: dtName || undefined,
          addressRegion: stName || undefined,
          addressCountry: 'IN',
        },
      },
    };
  }, [event]);

  usePageSeo({
    title: event
      ? event.seo?.metaTitle || `${event.title} | Tablighi Jamaat Ijtema India`
      : 'Tablighi Jamaat Ijtema Event | Ijtema India',
    description:
      event?.seo?.metaDescription ||
      event?.summary ||
      'Verified Tablighi Jamaat Ijtema dates, IST programme schedule, bayaan timings, and venue map.',
    keywords: event
      ? `${event.title}, Tablighi Jamaat Ijtema, ${typeof event.state === 'object' ? event.state.name : ''} Ijtema, Ijtema Schedule IST`
      : undefined,
    ogImage: event?.posterUrl || event?.galleryImages?.[0]?.url || undefined,
    jsonLd: eventJsonLd,
  });

  if (eventQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
        <LoadingState />
      </div>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
        <ErrorState
          message={(eventQuery.error as Error)?.message || 'Event not found'}
          onRetry={() => void eventQuery.refetch()}
        />
      </div>
    );
  }

  return (
    <EventDetailLoaded
      event={event}
      activeTab={activeTab}
      onTabChange={(id) => setSearchParams({ tab: id })}
      showMapEmbed={showMapEmbed}
      onShowMapEmbed={() => setShowMapEmbed(true)}
      showQr={showQr}
      onToggleQr={() => setShowQr((p) => !p)}
      shareFeedback={shareFeedback}
      onShare={async () => {
        const res = await shareEvent(event);
        setShareFeedback(res === 'copied' ? 'Link copied' : 'Shared');
        window.setTimeout(() => setShareFeedback(''), 2500);
      }}
    />
  );
}

function EventDetailLoaded({
  event,
  activeTab,
  onTabChange,
  showMapEmbed,
  onShowMapEmbed,
  showQr,
  onToggleQr,
  shareFeedback,
  onShare,
}: {
  event: NonNullable<Awaited<ReturnType<typeof publicApi.getEventBySlug>>['data']>;
  activeTab: (typeof VISIBLE_TABS)[number]['id'];
  onTabChange: (tab: (typeof VISIBLE_TABS)[number]['id']) => void;
  showMapEmbed: boolean;
  onShowMapEmbed: () => void;
  showQr: boolean;
  onToggleQr: () => void;
  shareFeedback: string;
  onShare: () => Promise<void>;
}) {
  const { i18n } = useTranslation();
  const live = useLiveEventStatus(event);
  const hasGujaratiContent = Boolean(
    event.translations?.gu || event.schedules?.some((s) => Boolean(s.translations?.gu?.title)),
  );
  const [langMode, setLangMode] = useState<ProgrammeLangMode>(() =>
    i18n.language === 'gu' && hasGujaratiContent
      ? 'gu'
      : hasGujaratiContent
        ? 'both'
        : 'en',
  );

  useEffect(() => {
    if (i18n.language === 'gu' && hasGujaratiContent) {
      setLangMode('gu');
    }
  }, [i18n.language, hasGujaratiContent]);

  const gu = event.translations?.gu;
  const useGuOnly = langMode === 'gu' && Boolean(gu);
  const displayTitle = useGuOnly && gu?.title ? gu.title : event.title;
  const displaySummary = useGuOnly && gu?.summary ? gu.summary : event.summary;
  const displayDescription = useGuOnly && gu?.description ? gu.description : event.description;
  const displayVenueName = useGuOnly && gu?.venueName ? gu.venueName : event.venueName;
  const displayVenueAddress = useGuOnly && gu?.venueAddress ? gu.venueAddress : event.venueAddress;
  const displayOrganizer = useGuOnly && gu?.organizerName ? gu.organizerName : event.organizerName;
  const displayInstructions =
    useGuOnly && gu?.importantInstructions ? gu.importantInstructions : event.importantInstructions;
  const displayDuaTime = useGuOnly && gu?.finalDuaTime ? gu.finalDuaTime : event.finalDua?.time;
  const displayDuaInstructions =
    useGuOnly && gu?.finalDuaInstructions
      ? gu.finalDuaInstructions
      : event.finalDua?.instructions;

  const stateObj = typeof event.state === 'object' ? event.state : null;
  const districtObj = typeof event.district === 'object' ? event.district : null;
  const categoryName = typeof event.category === 'object' ? event.category.name : 'Ijtema';
  const directionsUrl = buildDirectionsUrl(event);
  const announcements: AnnouncementDTO[] = event.announcements ?? [];
  const configuredFacilities = (event.facilities ?? []).filter((f) => f.available);
  const publicContacts = (event.contacts ?? []).filter((c) => c.isPublic !== false);
  const canonicalUrl = typeof window !== 'undefined' ? window.location.href : '';
  const isImageAsset = (url?: string, mime?: string) =>
    Boolean(mime?.startsWith('image/') || (url && /\.(jpe?g|png|webp|avif|svg)(\?|$)/i.test(url)));
  const mapDocuments = (event.documents ?? []).filter(
    (d) => d.docType === 'venue_map' || d.docType === 'route_map',
  );

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.summary,
    startDate: event.startDateTime,
    endDate: event.endDateTime,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: event.venueName,
      address: {
        '@type': 'PostalAddress',
        streetAddress: event.venueAddress,
        addressLocality: districtObj?.name,
        addressRegion: stateObj?.name,
        addressCountry: 'IN',
      },
    },
    organizer: {
      '@type': 'Organization',
      name: event.organizerName,
    },
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* Sage Backdrop Header Band */}
      <div className="border-b border-[#D1E7D8] bg-[#E8F5EC]/60 py-5 sm:py-7">
        <div className="mx-auto max-w-[1080px] space-y-4 px-4 sm:px-6">
          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="no-print flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#475569]"
          >
            <Link to="/" className="text-[#064E3B] hover:underline">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
            <Link to="/ijtema" className="text-[#064E3B] hover:underline">
              All Ijtema
            </Link>
            {stateObj && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                <Link to={`/states/${stateObj.slug}`} className="text-[#064E3B] hover:underline">
                  {stateObj.name}
                </Link>
              </>
            )}
            <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
            <span className="font-semibold text-[#111827]">{event.title}</span>
          </nav>

          {/* Clean Summary Header */}
          <header className="rounded-2xl border border-[#CBD5E1] bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <EventStatus
            status={live.lifecycleStatus}
            isSampleData={event.isSampleData}
            isVerified={event.isVerified}
          />
          <div className="flex flex-wrap items-center gap-2">
            {hasGujaratiContent && (
              <div
                className="no-print inline-flex rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] p-0.5"
                role="group"
                aria-label="Event language"
              >
                {(
                  [
                    { key: 'both', label: 'EN + ગુજરાતી' },
                    { key: 'en', label: 'English' },
                    { key: 'gu', label: 'ગુજરાતી' },
                  ] as const
                ).map((opt) => {
                  const selected = langMode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setLangMode(opt.key)}
                      className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[#064E3B] text-white'
                          : 'text-[#111827] hover:text-[#064E3B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
            <span className="text-xs font-semibold text-[#064E3B]">{categoryName}</span>
          </div>
        </div>

        <h1 className="mt-3 break-words text-2xl font-bold text-[#111827] sm:text-3xl">{displayTitle}</h1>
        {langMode === 'both' && gu?.title && (
          <p className="mt-0.5 text-lg font-bold text-[#064E3B]">{gu.title}</p>
        )}
        <p className="mt-1.5 break-words text-sm text-[#475569] sm:text-base">{displaySummary}</p>
        {langMode === 'both' && gu?.summary && (
          <p className="mt-1 break-words text-sm text-[#475569]">{gu.summary}</p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-[#F8FAF9] p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-[#475569]">Dates</p>
            <p className="mt-0.5 text-sm font-bold text-[#111827]">
              {live.istDateRangeLabel} ({live.totalDays} {live.totalDays === 1 ? 'Day' : 'Days'})
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#475569]">IST Timings</p>
            <p className="mt-0.5 text-sm font-bold text-[#111827]">
              {live.istStartFormatted} to {live.istEndFormatted} IST
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#475569]">Venue</p>
            <p className="mt-0.5 text-sm font-bold text-[#111827]">
              {displayVenueName}, {districtObj?.name}
            </p>
          </div>
        </div>

        {live.lifecycleStatus === 'ongoing' && (
          <div className="mt-4">
            <EventProgress
              currentDay={live.currentDay}
              totalDays={live.totalDays}
              percentage={live.progressPercentage}
            />
          </div>
        )}

        {event.overrideStatus === 'postponed' && event.postponedReason && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
            <strong>Postponed:</strong> {event.postponedReason}
          </div>
        )}

        {event.overrideStatus === 'cancelled' && event.cancelledReason && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
            <strong>Cancelled:</strong> {event.cancelledReason}
          </div>
        )}

        <div className="no-print mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#064E3B] px-5 text-sm font-bold text-white hover:bg-[#047857] sm:w-auto sm:text-base"
          >
            <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Get Directions</span>
          </a>
          <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={() => downloadIcsFile(event)}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 text-center text-sm font-semibold text-[#111827] hover:border-[#064E3B] sm:whitespace-nowrap sm:px-4"
            >
              <CalendarPlus className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span>Add to Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => void onShare()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 text-center text-sm font-semibold text-[#111827] hover:border-[#064E3B] sm:whitespace-nowrap sm:px-4"
            >
              <Share2 className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span>{shareFeedback || 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print event details"
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-center text-sm font-semibold text-[#111827] hover:border-[#064E3B] sm:whitespace-nowrap sm:px-4"
            >
              <Printer className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onToggleQr}
              aria-expanded={showQr}
              aria-label="Toggle QR code"
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-center text-sm font-semibold text-[#111827] hover:border-[#064E3B] sm:whitespace-nowrap sm:px-4"
            >
              <QrCode className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span>QR</span>
            </button>
          </div>
        </div>

        {showQr && canonicalUrl && (
          <div className="mt-4 inline-flex flex-col items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-4">
            <QRCodeSVG value={canonicalUrl} size={120} fgColor="#064E3B" />
            <span className="text-xs text-[#475569]">Scan to open on phone</span>
          </div>
        )}
          </header>
        </div>
      </div>

      {/* Interactive Tabs & Sections Band */}
      <div className="bg-[#F8FAF9] py-6 sm:py-8">
        <div className="mx-auto max-w-[1080px] space-y-6 px-4 sm:px-6">
          {/* Clean 6-Tab Navigation */}
          <div
            role="tablist"
        aria-label="Event details sections"
        className="no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      >
        {VISIBLE_TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold transition-colors ${
                selected
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#064E3B] hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Overview (includes About, Final Dua, and Guidelines cleanly) */}
      <section
        id="panel-overview"
        role="tabpanel"
        aria-labelledby="tab-overview"
        hidden={activeTab !== 'overview'}
        className="space-y-5"
      >
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#111827]">
            {useGuOnly ? 'આ ઇજ્તેમા વિશે માહિતી' : 'About this Gathering'}
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#475569] sm:text-base">
            {displayDescription}
          </p>
          {langMode === 'both' && gu?.description && (
            <p className="whitespace-pre-line border-t border-[#E2E8F0] pt-3 text-sm leading-relaxed text-[#475569]">
              {gu.description}
            </p>
          )}

          <dl className="grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold text-[#475569]">Organizer</dt>
              <dd className="mt-1 text-sm font-semibold text-[#111827]">
                {displayOrganizer}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#475569]">Full Address</dt>
              <dd className="mt-1 text-sm text-[#111827]">
                {displayVenueName}, {displayVenueAddress}
              </dd>
            </div>
          </dl>

          {displayInstructions && (
            <div className="rounded-xl bg-[#E8F5EC] p-4 text-sm text-[#064E3B]">
              <strong>{useGuOnly ? 'નોંધ:' : 'Note:'}</strong> {displayInstructions}
            </div>
          )}
        </div>

        {event.finalDua?.available && (
          <div className="rounded-2xl border border-[#C9A96E] bg-white p-5">
            <h2 className="text-base font-bold text-[#064E3B]">
              {useGuOnly ? 'આખરી દુઆનો સમય' : 'Final Dua Schedule'}
            </h2>
            <p className="mt-1.5 text-sm text-[#111827]">
              {event.finalDua.date} at <strong>{displayDuaTime}</strong>
            </p>
            {displayDuaInstructions && (
              <p className="mt-1 text-sm text-[#475569]">{displayDuaInstructions}</p>
            )}
            {langMode === 'both' && gu?.finalDuaInstructions && (
              <p className="mt-1 text-xs text-[#475569]">{gu.finalDuaInstructions}</p>
            )}
          </div>
        )}

        {mapDocuments.length > 0 && (
          <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#111827]">Campus &amp; Venue Layout Map</h2>
              <button
                type="button"
                onClick={() => onTabChange('location')}
                className="min-h-[44px] rounded-xl border border-[#064E3B] bg-[#E8F5EC] px-4 text-xs font-bold text-[#064E3B] hover:bg-[#064E3B] hover:text-white"
              >
                Open Location Details
              </button>
            </div>
            {mapDocuments.map((doc, idx) =>
              isImageAsset(doc.url, doc.mimeType) ? (
                <a
                  key={idx}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAF9]"
                >
                  <img
                    src={doc.url}
                    alt={doc.title}
                    loading="lazy"
                    className="max-h-[460px] w-full object-contain"
                  />
                </a>
              ) : null,
            )}
          </div>
        )}

        {event.guidelines && event.guidelines.length > 0 && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-base font-bold text-[#111827]">Attendee Guidelines</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#475569]">
              {event.guidelines.map((g, idx) => (
                <li key={idx}>{g}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Programme */}
      <section
        id="panel-programme"
        role="tabpanel"
        aria-labelledby="tab-programme"
        hidden={activeTab !== 'programme'}
      >
        <ProgrammeTimeline
          schedules={event.schedules}
          activeSessionId={live.currentSession?._id}
          activeSessionTitle={live.currentSession?.title}
          langMode={langMode}
          onLangModeChange={setLangMode}
        />
      </section>

      {/* Location */}
      <section
        id="panel-location"
        role="tabpanel"
        aria-labelledby="tab-location"
        hidden={activeTab !== 'location'}
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6"
      >
        <div className="flex items-start gap-2.5 text-sm">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#064E3B]" aria-hidden="true" />
          <div>
            <p className="font-bold text-[#111827]">{displayVenueName}</p>
            <p className="text-[#475569]">{displayVenueAddress}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {event.nearbyRailwayStation && (
            <div className="rounded-xl bg-[#F8FAF9] p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B]">
                <Train className="h-4 w-4" aria-hidden="true" />
                <span>Nearest Railway Station</span>
              </p>
              <p className="mt-1 text-sm text-[#111827]">{event.nearbyRailwayStation}</p>
            </div>
          )}
          {event.nearbyBusStation && (
            <div className="rounded-xl bg-[#F8FAF9] p-4">
              <p className="text-xs font-semibold text-[#064E3B]">Nearest Bus Stand</p>
              <p className="mt-1 text-sm text-[#111827]">{event.nearbyBusStation}</p>
            </div>
          )}
          {event.transportInstructions && (
            <div className="rounded-xl bg-[#F8FAF9] p-4">
              <p className="text-xs font-semibold text-[#064E3B]">Transport Guidance</p>
              <p className="mt-1 text-sm text-[#475569]">{event.transportInstructions}</p>
            </div>
          )}
          {event.entryExitInfo && (
            <div className="rounded-xl bg-[#F8FAF9] p-4">
              <p className="text-xs font-semibold text-[#064E3B]">Entry & Exit Gates</p>
              <p className="mt-1 text-sm text-[#475569]">{event.entryExitInfo}</p>
            </div>
          )}
          {event.parkingInfo && (
            <div className="rounded-xl bg-[#F8FAF9] p-4 sm:col-span-2">
              <p className="text-xs font-semibold text-[#064E3B]">Parking</p>
              <p className="mt-1 text-sm text-[#475569]">{event.parkingInfo}</p>
            </div>
          )}
        </div>

        {typeof event.latitude === 'number' && typeof event.longitude === 'number' && (
          <div className="pt-2">
            {!showMapEmbed ? (
              <button
                type="button"
                onClick={onShowMapEmbed}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B] bg-white px-4 text-sm font-semibold text-[#064E3B] hover:bg-[#E8F5EC]"
              >
                Load Interactive Map (On Demand)
              </button>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
                <iframe
                  title={`Map of ${event.venueName}`}
                  width="100%"
                  height="300"
                  loading="lazy"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${event.longitude - 0.02}%2C${event.latitude - 0.02}%2C${event.longitude + 0.02}%2C${event.latitude + 0.02}&layer=mapnik&marker=${event.latitude}%2C${event.longitude}`}
                />
              </div>
            )}
          </div>
        )}

        {mapDocuments.length > 0 && (
          <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
            <h3 className="text-base font-bold text-[#111827]">Campus &amp; Venue Layout Map</h3>
            <div className="grid grid-cols-1 gap-4">
              {mapDocuments.map((doc, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#064E3B]">{doc.title}</p>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#047857]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Open / Download Map</span>
                    </a>
                  </div>
                  {isImageAsset(doc.url, doc.mimeType) && (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
                    >
                      <img
                        src={doc.url}
                        alt={doc.title}
                        loading="lazy"
                        className="w-full max-h-[640px] object-contain"
                      />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Facilities */}
      <section
        id="panel-facilities"
        role="tabpanel"
        aria-labelledby="tab-facilities"
        hidden={activeTab !== 'facilities'}
      >
        {configuredFacilities.length === 0 ? (
          <EmptyState
            title="Facilities not configured yet"
            description="Public facility details will appear once confirmed by organizers."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {configuredFacilities.map((fac) => (
              <div key={fac.key} className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                <h3 className="text-sm font-bold text-[#064E3B]">{fac.label}</h3>
                {fac.details && <p className="mt-1 text-sm text-[#475569]">{fac.details}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Updates & Downloads */}
      <section
        id="panel-updates"
        role="tabpanel"
        aria-labelledby="tab-updates"
        hidden={activeTab !== 'updates'}
        className="space-y-6"
      >
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#111827]">Event Announcements</h2>
          {announcements.length === 0 ? (
            <EmptyState
              title="No active announcements"
              description="Venue, timing, and travel notices will appear here when posted."
            />
          ) : (
            <AnnouncementBanner announcements={announcements} />
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#111827]">Downloads</h2>
          {!event.documents || event.documents.length === 0 ? (
            <EmptyState
              title="No downloads attached"
              description="Official posters, route maps, and PDF schedules will appear here when uploaded."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {event.documents.map((doc, idx) => (
                <a
                  key={idx}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 hover:border-[#064E3B]"
                >
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-[#111827]">{doc.title}</p>
                    <p className="text-xs uppercase text-[#475569]">{doc.docType.replace('_', ' ')}</p>
                  </div>
                  <Download className="h-5 w-5 shrink-0 text-[#064E3B]" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Contact */}
      <section
        id="panel-contact"
        role="tabpanel"
        aria-labelledby="tab-contact"
        hidden={activeTab !== 'contact'}
      >
        {publicContacts.length === 0 ? (
          <EmptyState
            title="No public contacts listed"
            description="Submit an enquiry through the Ijtema India Contact page."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {publicContacts.map((c, idx) => (
              <div key={idx} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-1.5">
                <span className="inline-block rounded-md bg-[#E8F5EC] px-2.5 py-0.5 text-xs font-semibold text-[#064E3B]">
                  {c.roleCategory}
                </span>
                <h3 className="text-base font-bold text-[#111827]">{c.name}</h3>
                {c.phone && (
                  <p className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                    <a href={`tel:${c.phone}`} className="font-semibold text-[#111827] hover:underline">
                      {c.phone}
                    </a>
                  </p>
                )}
                {c.notes && <p className="text-xs text-[#475569]">{c.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
        </div>
      </div>
    </div>
  );
}
