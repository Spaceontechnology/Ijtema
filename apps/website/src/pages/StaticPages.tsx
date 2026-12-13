import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, MinusCircle, Phone, PlusCircle, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { contactEnquirySchema } from '@ijtema/shared';
import { z } from 'zod';
import { pickLocalized } from '../locales/i18n';
import { publicApi } from '../services/api';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { usePageSeo } from '../utils/seo';

export function CmsPageView({ forcedSlug }: { forcedSlug?: string }) {
  const { slug: routeSlug } = useParams();
  const slug = forcedSlug || routeSlug || 'about-us';
  const { i18n } = useTranslation();
  const lang = i18n.language;

  const query = useQuery({
    queryKey: ['public-page', slug],
    queryFn: () => publicApi.getPageBySlug(slug),
    enabled: Boolean(slug),
  });

  const page = query.data?.data;

  usePageSeo({
    title: page ? page.seo?.metaTitle || `${page.title} | Ijtema India` : 'Ijtema India Information',
    description:
      page?.seo?.metaDescription ||
      page?.summary ||
      'Official guidelines and information for Tablighi Jamaat Ijtema gatherings across India.',
    canonicalPath: forcedSlug ? `/${forcedSlug === 'about-us' ? 'about' : forcedSlug}` : `/pages/${slug}`,
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <LoadingState />
      </div>
    );
  }

  if (query.isError || !page) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <ErrorState onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const tr = page.translations?.[lang];
  const title = pickLocalized(
    tr ? { [lang]: tr.title } : undefined,
    page.title,
    lang,
  );
  const content = pickLocalized(
    tr ? { [lang]: tr.content } : undefined,
    page.content,
    lang,
  );

  return (
    <div>
      <PageHeader
        maxWidth="max-w-[900px]"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: title }]}
        title={title}
        description={page.summary || undefined}
      />

      <article className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <div className="rounded-2xl border border-[#CBD5E1]/90 bg-white p-6 sm:p-8">
            <div className="space-y-4 break-words whitespace-pre-line text-base leading-relaxed text-[#111827]">
              {content}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export function FaqsPage() {
  const [openId, setOpenId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['public-faqs'],
    queryFn: () => publicApi.getFaqs(),
  });

  const faqs = query.data?.data ?? [];

  const faqJsonLd = useMemo(
    () =>
      faqs.length > 0
        ? {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.slice(0, 20).map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          }
        : undefined,
    [faqs],
  );

  usePageSeo({
    title: 'Tablighi Jamaat Ijtema FAQs (Timings, Stay & Facilities) | Ijtema India',
    description:
      'Answers to common attendee questions about Tablighi Jamaat Ijtema timings, accommodation, wudu, food, medical camps, and transport.',
    canonicalPath: '/faqs',
    jsonLd: faqJsonLd,
  });

  return (
    <div>
      <PageHeader
        maxWidth="max-w-[900px]"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'FAQs' }]}
        title="Frequently Asked Questions"
        description="Practical answers about Ijtema schedules, IST timings, accessibility, and updates."
      />

      <section aria-label="FAQ list" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[900px] space-y-6 px-4 sm:px-6">
          {query.isLoading && <LoadingState />}
          {query.isError && <ErrorState onRetry={() => void query.refetch()} />}

          {!query.isLoading && !query.isError && faqs.length === 0 && (
            <EmptyState
              title="No FAQs published yet"
              description="Questions and answers added in the admin panel appear here."
            />
          )}

          <div className="space-y-3">
        {faqs.map((faq) => {
          const isOpen = openId === faq._id;
          return (
            <div
              key={faq._id}
              className={`rounded-2xl border transition-colors ${
                isOpen
                  ? 'border-[#052E23] bg-[#052E23] text-white'
                  : 'border-[#E2E8F0] bg-white hover:border-[#064E3B]/45'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : faq._id)}
                className={`flex min-h-[58px] w-full items-center gap-3.5 p-5 text-left text-base font-bold ${
                  isOpen ? 'text-[#D8B979]' : 'text-[#111827]'
                }`}
              >
                {isOpen ? (
                  <MinusCircle className="h-5 w-5 shrink-0 text-[#D8B979]" aria-hidden="true" />
                ) : (
                  <PlusCircle className="h-5 w-5 shrink-0 text-[#475569]" aria-hidden="true" />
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
      </section>
    </div>
  );
}

const DEVELOPER_CONTACTS = [
  { name: 'Patel Arsh', phone: '+91 70691 82990', tel: '+917069182990' },
  { name: 'Masu Safdar', phone: '+91 99980 75970', tel: '+919998075970' },
] as const;

type ContactFormValues = z.infer<typeof contactEnquirySchema>;

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  usePageSeo({
    title: 'Contact Ijtema India Desk & Submit Gathering Update | Ijtema India',
    description:
      'Contact the Ijtema India team to submit a state or district Tablighi Jamaat Ijtema notice, correction, or travel question.',
    canonicalPath: '/contact',
  });

  const statesQuery = useQuery({
    queryKey: ['public-states'],
    queryFn: () => publicApi.getStates(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactEnquirySchema),
  });

  const mutation = useMutation({
    mutationFn: (values: ContactFormValues) => publicApi.submitContact(values),
    onSuccess: () => {
      setSubmitted(true);
      reset();
    },
  });

  return (
    <div>
      <PageHeader
        maxWidth="max-w-[900px]"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Contact & Help' }]}
        title="Contact and Help Desk"
        description="Report a schedule correction, submit venue updates, or request visitor assistance."
      />

      <section aria-labelledby="developer-contacts-heading" className="border-b border-[#E2E8F0] bg-white py-7 sm:py-8">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="developer-contacts-heading"
                className="text-lg font-bold text-[#111827]"
              >
                Developer Support Numbers
              </h2>
              <p className="text-sm text-[#475569]">
                Technical management and portal support by SpaceOn Technology.
              </p>
            </div>
            <div className="sm:self-center">
              <Link
                to="/volunteer"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B] bg-[#E8F5EC] px-4 text-xs font-bold text-[#064E3B] hover:bg-[#064E3B] hover:text-white"
              >
                Volunteer State / District-Wise
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DEVELOPER_CONTACTS.map((dev) => (
              <div
                key={dev.tel}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#CBD5E1]/90 bg-[#F8FAF9] p-4"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#064E3B]">
                    Developer
                  </p>
                  <p className="mt-0.5 text-base font-bold text-[#111827]">{dev.name}</p>
                </div>
                <a
                  href={`tel:${dev.tel}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#064E3B]/25 bg-white px-4 text-sm font-bold text-[#064E3B] transition-colors hover:border-[#064E3B] hover:bg-[#E8F5EC]"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{dev.phone}</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-label="Send an enquiry" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[900px] space-y-6 px-4 sm:px-6">
          {submitted && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-[#047857]/30 bg-[#E8F5EC] p-5 text-[#064E3B]"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Enquiry submitted</p>
                <p className="mt-1 text-sm">
                  Thank you. Your message has been recorded for review by the portal desk.
                </p>
              </div>
            </div>
          )}

          <form
            noValidate
            onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
            className="space-y-4 rounded-2xl border border-[#CBD5E1]/90 bg-white p-6 sm:p-8"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="mb-1 block text-sm font-semibold text-[#111827]">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  placeholder="Your Name"
                  aria-invalid={Boolean(errors.name)}
                  {...register('name')}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                />
                {errors.name && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="mb-1 block text-sm font-semibold text-[#111827]">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="email@example.com"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email')}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                />
                {errors.email && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-phone" className="mb-1 block text-sm font-semibold text-[#111827]">
                  Phone Number (Optional)
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  placeholder="+91 ..."
                  {...register('phone')}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="contact-state" className="mb-1 block text-sm font-semibold text-[#111827]">
                  State (Optional)
                </label>
                <select
                  id="contact-state"
                  {...register('state')}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                >
                  <option value="">Select state</option>
                  {(statesQuery.data?.data ?? []).map((s) => (
                    <option key={s._id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="mb-1 block text-sm font-semibold text-[#111827]">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                placeholder="e.g. District Ijtema date update"
                aria-invalid={Boolean(errors.subject)}
                {...register('subject')}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
              />
              {errors.subject && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                  {errors.subject.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="contact-message" className="mb-1 block text-sm font-semibold text-[#111827]">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                placeholder="Write your message or question here..."
                aria-invalid={Boolean(errors.message)}
                {...register('message')}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] p-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
              />
              {errors.message && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                  {errors.message.message}
                </p>
              )}
            </div>

            {mutation.isError && (
              <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                {(mutation.error as Error)?.message || 'Unable to submit enquiry'}
              </p>
            )}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{mutation.isPending ? 'Sending...' : 'Send Enquiry'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

export function NotFoundPage() {
  usePageSeo({
    title: '404 Page Not Found | Ijtema India',
    description: 'The requested page could not be found on Ijtema India.',
    robots: 'noindex, nofollow',
  });

  return (
    <div>
      <PageHeader
        maxWidth="max-w-[900px]"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: '404 Not Found' }]}
        title="404: Page Not Found"
        description="The page you requested does not exist or may have moved."
      />
      <section className="bg-[#F8FAF9] py-12">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <div className="rounded-2xl border border-[#CBD5E1]/90 bg-white p-6 sm:p-8">
            <p className="text-base text-[#334155]">
              Explore active Tablighi Jamaat Ijtema dates across India or return to the homepage.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#047857]"
              >
                Go to Home
              </Link>
              <Link
                to="/ijtema"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B] bg-white px-5 text-sm font-semibold text-[#064E3B] hover:bg-[#E8F5EC]"
              >
                Browse All Ijtema
              </Link>
              <Link
                to="/contact"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#111827] hover:bg-[#F8FAF9]"
              >
                Contact Desk
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
