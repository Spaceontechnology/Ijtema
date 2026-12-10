import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../locales/i18n';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';
import { BlogCard } from '../components/BlogCard';
import type { BlogPostDTO, IjtemaEventDTO } from '@ijtema/shared';

const baseEvent: IjtemaEventDTO = {
  _id: 'evt-1',
  title: 'Gujarat State Ijtema',
  slug: 'gujarat-state-ijtema-2026',
  summary: 'Sample state gathering',
  description: 'Sample description',
  category: { _id: 'cat-1', name: 'State Ijtema', slug: 'state-ijtema' },
  state: { _id: 'st-1', name: 'Gujarat', slug: 'gujarat', code: 'GJ', type: 'state', isActive: true },
  district: { _id: 'dt-1', name: 'Ahmedabad', slug: 'ahmedabad', state: 'st-1', isActive: true },
  venueName: 'Sanand Road Ground',
  venueAddress: 'Ahmedabad, Gujarat',
  startDateTime: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
  endDateTime: new Date(Date.now() + 3600 * 1000 * 24).toISOString(),
  organizerName: 'Gujarat Desk',
  schedules: [],
  facilities: [],
  guidelines: [],
  contacts: [],
  documents: [],
  publicationStatus: 'published',
  overrideStatus: 'none',
  isFeatured: true,
  isVerified: false,
  isSampleData: true,
  displayPriority: 100,
  computedStatus: {
    lifecycleStatus: 'ongoing',
    remainingDays: 1,
    remainingHours: 0,
    remainingMinutes: 0,
    countdownLabel: 'Live Now',
    currentDay: 2,
    totalDays: 3,
    progressPercentage: 50,
    currentSession: null,
    istStartFormatted: '08:00 AM',
    istEndFormatted: '08:00 PM',
    istDateRangeLabel: '08-10 December 2026',
  },
};

describe('Public Ijtema Cards', () => {
  it('renders OngoingIjtemaCard with Live Now and View Live Programme link', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <OngoingIjtemaCard event={baseEvent} />
        </MemoryRouter>
      </I18nextProvider>,
    );

    expect(screen.getByText('Gujarat State Ijtema')).toBeInTheDocument();
    expect(screen.getAllByText(/LIVE NOW/).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /View Live Programme/i })).toBeInTheDocument();
  });

  it('renders UpcomingIjtemaCard with dynamic countdown and View Details link', () => {
    const upcoming: IjtemaEventDTO = {
      ...baseEvent,
      _id: 'evt-2',
      title: 'Rajkot District Ijtema',
      startDateTime: new Date(Date.now() + 3600 * 1000 * 24 * 9).toISOString(),
      endDateTime: new Date(Date.now() + 3600 * 1000 * 24 * 12).toISOString(),
    };

    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <UpcomingIjtemaCard event={upcoming} />
        </MemoryRouter>
      </I18nextProvider>,
    );

    expect(screen.getByText('Rajkot District Ijtema')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View Details/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Share Rajkot District Ijtema/i })).toBeInTheDocument();
  });

  it('renders BlogCard with category, title, and author attribution', () => {
    const samplePost: BlogPostDTO = {
      _id: 'blog-1',
      title: 'Planning Your Visit to a 3-Day Ijtema',
      slug: 'planning-visit-3-day-ijtema',
      category: 'Travel Guidance',
      authorName: 'Ijtema India Desk',
      excerpt: 'Pre-travel preparation checklist for visitors.',
      content: 'Detailed guidance text.',
      coverImageUrl: '/images/card-ijtema.webp',
      isFeatured: true,
      isPublished: true,
    };

    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <BlogCard post={samplePost} />
        </MemoryRouter>
      </I18nextProvider>,
    );

    expect(screen.getByText('Travel Guidance')).toBeInTheDocument();
    expect(screen.getByText('Planning Your Visit to a 3-Day Ijtema')).toBeInTheDocument();
    expect(screen.getByText('Ijtema India Desk')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Planning Your Visit to a 3-Day Ijtema/i }),
    ).toHaveAttribute('href', '/blog/planning-visit-3-day-ijtema');
  });
});
