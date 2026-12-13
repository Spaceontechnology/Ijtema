import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { authApi } from './services/adminApi';
import { useAuthStore } from './stores/useAuthStore';
import { ToastRegion } from './components/AdminUI';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { EventsListPage } from './pages/EventsListPage';
import { EventWizardPage } from './pages/EventWizardPage';
import {
  CitiesAdminPage,
  DistrictsAdminPage,
  StatesAdminPage,
  VenuesAdminPage,
} from './pages/GeographyPages';
import { ProgrammeManagerPage } from './pages/ProgrammeManagerPage';
import {
  AnnouncementsAdminPage,
  BlogsAdminPage,
  FaqsAdminPage,
  HomepageBuilderPage,
  MediaAdminPage,
  MenusAdminPage,
  PagesAdminPage,
} from './pages/CmsPages';
import {
  ActivityLogsPage,
  EnquiriesAdminPage,
  RolesAdminPage,
  SettingsAdminPage,
  UsersAdminPage,
} from './pages/SystemPages';
import { VolunteersAdminPage } from './pages/VolunteersAdminPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 20_000 } },
});

function ProtectedRoutes() {
  const { accessToken, initialized, setInitialized, setUser } = useAuthStore();

  useEffect(() => {
    if (accessToken) {
      if (!initialized) setInitialized(true);
      return;
    }
    let active = true;
    authApi.refreshSession().finally(() => {
      if (active) setInitialized(true);
    });
    return () => {
      active = false;
    };
  }, [accessToken, initialized, setInitialized]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const syncProfile = () => {
      if (document.visibilityState === 'hidden') return;
      authApi
        .me()
        .then((res) => {
          if (active && res.data) setUser(res.data);
        })
        .catch(() => {
          // Handled automatically by apiRequest session refresh/clear on 401
        });
    };
    window.addEventListener('focus', syncProfile);
    document.addEventListener('visibilitychange', syncProfile);
    return () => {
      active = false;
      window.removeEventListener('focus', syncProfile);
      document.removeEventListener('visibilitychange', syncProfile);
    };
  }, [accessToken, setUser]);

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAF9] text-sm font-semibold text-[#475569]">
        Verifying admin session...
      </div>
    );
  }

  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AdminLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/events" element={<EventsListPage title="All Ijtema" />} />
        <Route path="/events/new" element={<EventWizardPage />} />
        <Route path="/events/:id/edit" element={<EventWizardPage />} />
        <Route
          path="/events/upcoming"
          element={<EventsListPage presetLifecycle="upcoming" title="Upcoming Ijtema" />}
        />
        <Route
          path="/events/ongoing"
          element={<EventsListPage presetLifecycle="ongoing" title="Ongoing Ijtema" />}
        />
        <Route
          path="/events/completed"
          element={<EventsListPage presetLifecycle="completed" title="Completed Ijtema" />}
        />
        <Route
          path="/events/drafts"
          element={<EventsListPage presetPublication="draft" title="Draft Listings" />}
        />
        <Route
          path="/events/pending"
          element={<EventsListPage presetPublication="pending_approval" title="Pending Approvals" />}
        />
        <Route path="/programmes" element={<ProgrammeManagerPage />} />

        <Route path="/states" element={<StatesAdminPage />} />
        <Route path="/districts" element={<DistrictsAdminPage />} />
        <Route path="/cities" element={<CitiesAdminPage />} />
        <Route path="/venues" element={<VenuesAdminPage />} />

        <Route path="/announcements" element={<AnnouncementsAdminPage />} />
        <Route path="/media" element={<MediaAdminPage />} />
        <Route path="/documents" element={<MediaAdminPage filterKind="document" />} />
        <Route path="/pages" element={<PagesAdminPage />} />
        <Route path="/homepage-builder" element={<HomepageBuilderPage />} />
        <Route path="/menus" element={<MenusAdminPage />} />
        <Route path="/blogs" element={<BlogsAdminPage />} />
        <Route path="/faqs" element={<FaqsAdminPage />} />

        <Route path="/enquiries" element={<EnquiriesAdminPage />} />
        <Route path="/volunteers" element={<VolunteersAdminPage />} />
        <Route path="/users" element={<UsersAdminPage />} />
        <Route path="/roles" element={<RolesAdminPage />} />
        <Route path="/activity-logs" element={<ActivityLogsPage />} />
        <Route path="/settings" element={<SettingsAdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminLayout>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<LoginPage />} />
          <Route path="/*" element={<ProtectedRoutes />} />
        </Routes>
        <ToastRegion />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
