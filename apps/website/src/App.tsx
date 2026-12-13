import {
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { Route, Routes } from 'react-router-dom';
import i18n from './locales/i18n';
import { PublicLayout } from './layouts/PublicLayout';
import { HomePage } from './pages/HomePage';
import { EventsListingPage } from './pages/EventsListingPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { StateDetailPage, StatesPage } from './pages/StatesPage';
import { DistrictDetailPage, DistrictsPage } from './pages/DistrictsPage';
import { CalendarPage } from './pages/CalendarPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { BlogDetailPage, BlogListPage } from './pages/BlogPage';
import { GalleryPage } from './pages/GalleryPage';
import { CmsPageView, ContactPage, FaqsPage, NotFoundPage } from './pages/StaticPages';
import { VolunteerPage } from './pages/VolunteerPage';

export function AppRoutes() {
  return (
    <PublicLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/ijtema" element={<EventsListingPage />} />
        <Route path="/ijtema/:stateSlug/:districtSlug/:slug" element={<EventDetailPage />} />
        <Route path="/events/:slug" element={<EventDetailPage />} />
        <Route path="/states" element={<StatesPage />} />
        <Route path="/states/:slug" element={<StateDetailPage />} />
        <Route path="/districts" element={<DistrictsPage />} />
        <Route path="/districts/:slug" element={<DistrictDetailPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/announcements" element={<AnnouncementsPage />} />
        <Route path="/blog" element={<BlogListPage />} />
        <Route path="/blog/:slug" element={<BlogDetailPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/guidelines" element={<CmsPageView forcedSlug="guidelines" />} />
        <Route path="/about" element={<CmsPageView forcedSlug="about-us" />} />
        <Route path="/faqs" element={<FaqsPage />} />
        <Route path="/volunteer" element={<VolunteerPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/pages/:slug" element={<CmsPageView />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </PublicLayout>
  );
}

export function createWebsiteQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
      },
    },
  });
}

export function App({
  queryClient,
  dehydratedState,
}: {
  queryClient?: QueryClient;
  dehydratedState?: DehydratedState | null;
}) {
  const client = queryClient ?? createWebsiteQueryClient();
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <HydrationBoundary state={dehydratedState}>
          <AppRoutes />
        </HydrationBoundary>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
