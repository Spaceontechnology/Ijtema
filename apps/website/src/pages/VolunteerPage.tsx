import { zodResolver } from '@hookform/resolvers/zod';
import { volunteerApplySchema } from '@ijtema/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { PageHeader } from '../components/PageHeader';
import { publicApi } from '../services/api';
import { usePageSeo } from '../utils/seo';

type VolunteerFormValues = z.infer<typeof volunteerApplySchema>;

export function VolunteerPage() {
  const [submitted, setSubmitted] = useState(false);

  usePageSeo({
    title: 'Join as a State or District Volunteer (Khidmat) | Ijtema India',
    description:
      'Volunteer state-wise or district-wise to collect and keep verified Tablighi Jamaat Ijtema dates, timings, and venue details accurate for the community for Sawab, without salary.',
    canonicalPath: '/volunteer',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Join as a State or District Volunteer (Khidmat)',
      url: 'https://ijtema.in/volunteer',
      description:
        'Unpaid voluntary community coordination program to help collect and maintain verified Ijtema schedules state-wise and district-wise across India.',
    },
  });

  const statesQuery = useQuery({
    queryKey: ['public-states'],
    queryFn: () => publicApi.getStates(),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<VolunteerFormValues>({
    resolver: zodResolver(volunteerApplySchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      scopeType: 'district',
      stateId: '',
      districtId: '',
      city: '',
      experienceNote: '',
      voluntaryAcknowledged: false,
    },
  });

  const selectedStateId = watch('stateId');
  const scopeType = watch('scopeType');

  const districtsQuery = useQuery({
    queryKey: ['public-state-districts', selectedStateId],
    queryFn: () => publicApi.getStateDistricts(selectedStateId),
    enabled: Boolean(selectedStateId),
  });

  useEffect(() => {
    setValue('districtId', '');
  }, [selectedStateId, setValue]);

  const mutation = useMutation({
    mutationFn: (values: VolunteerFormValues) => publicApi.submitVolunteer(values),
    onSuccess: () => {
      setSubmitted(true);
      reset({
        name: '',
        email: '',
        phone: '',
        scopeType: 'district',
        stateId: '',
        districtId: '',
        city: '',
        experienceNote: '',
        voluntaryAcknowledged: false,
      });
    },
  });

  const districts = districtsQuery.data?.data ?? [];

  return (
    <div>
      <PageHeader
        maxWidth="max-w-[1080px]"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Become a Volunteer' }]}
        title="Join as a State or District Volunteer"
        description="Serve the community through unpaid khidmat (for Sawab, with no salary) by gathering and updating verified State and District Ijtema details."
      />

      <section aria-label="Volunteer registration and responsibilities" className="bg-[#F8FAF9] py-8 sm:py-12">
        <div className="mx-auto grid max-w-[1080px] grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12">
          {/* Left Column: Mission & Khidmat Clarity */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[#CBD5E1]/90 bg-white p-6">
              <div className="flex items-center gap-2.5 text-[#064E3B]">
                <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#111827]">
                  Why Volunteer State or District-Wise?
                </h2>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Many attendees, elders, and outstation Jamaats travel long distances looking for exact Ijtema dates, 3:00 PM start and Final Dua timings, and ground directions. Local volunteers help keep every district accurate.
              </p>

              <ul className="mt-5 space-y-4 text-sm text-[#111827]">
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Gather Verified Local Details</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">
                      Confirm authentic Ijtema dates, venue address, starting time, and approximate Final Dua time from local mashwara desks.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Manage State or District Listings</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">
                      Once reviewed and approved by the portal team, coordinators can receive scoped State or District access to add and update listings directly.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Help Travellers Across India</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">
                      Accurate announcements, station guidance, and facility updates make travel smoother for thousands of visitors.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#052E23] bg-[#052E23] p-6 text-white">
              <div className="flex items-center gap-2.5 text-[#D8B979]">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-bold">Purely Voluntary Khidmat (No Salary)</h2>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#E8F5EC]">
                This is a sincere, non-paid community service done purely for Sawab (reward) and helping visitors reach verified Ijtema gatherings. No salary, fees, or monetary payment is involved.
              </p>
              <div className="mt-4 border-t border-white/15 pt-4 text-xs text-[#E8F5EC]/90">
                Prefer to send a single schedule correction right now instead?{' '}
                <Link
                  to="/contact"
                  className="font-bold text-[#D8B979] underline underline-offset-2 hover:text-white"
                >
                  Submit via Contact Desk
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Volunteer Application Form */}
          <div className="lg:col-span-7">
            {submitted && (
              <div
                role="status"
                className="mb-5 flex items-start gap-3 rounded-2xl border border-[#047857]/40 bg-[#E8F5EC] p-5 text-[#064E3B]"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-2">
                  <p className="font-bold">JazakAllahu Khayran! Volunteer application received.</p>
                  <p className="text-sm text-[#111827]">
                    We have sent a confirmation email to your inbox. Our coordination desk will review your details and contact you on WhatsApp, phone, or email for your State or District coordination access.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to="/ijtema"
                      className="inline-flex min-h-[44px] items-center rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#047857]"
                    >
                      View All Ijtema
                    </Link>
                    <Link
                      to="/"
                      className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#F8FAF9]"
                    >
                      Return to Home
                    </Link>
                  </div>
                </div>
              </div>
            )}

            <form
              noValidate
              onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
              className="space-y-5 rounded-2xl border border-[#CBD5E1]/90 bg-white p-6 sm:p-8"
            >
              <div>
                <h2 className="text-lg font-bold text-[#111827]">Volunteer Registration Form</h2>
                <p className="mt-1 text-xs text-[#475569]">
                  Choose whether you want to coordinate an entire State or your local District.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vol-name" className="mb-1 block text-sm font-semibold text-[#111827]">
                    Full Name
                  </label>
                  <input
                    id="vol-name"
                    type="text"
                    placeholder="Your Full Name"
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
                  <label htmlFor="vol-phone" className="mb-1 block text-sm font-semibold text-[#111827]">
                    Mobile / WhatsApp Number
                  </label>
                  <input
                    id="vol-phone"
                    type="tel"
                    placeholder="+91 98..."
                    aria-invalid={Boolean(errors.phone)}
                    {...register('phone')}
                    className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                  />
                  {errors.phone && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {errors.phone.message}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="vol-email" className="mb-1 block text-sm font-semibold text-[#111827]">
                    Email Address (used for coordinator login if approved)
                  </label>
                  <input
                    id="vol-email"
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
              </div>

              {/* Scope Selection */}
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold text-[#111827]">
                  Responsibility Area Preference
                </legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                      scopeType === 'district'
                        ? 'border-[#064E3B] bg-[#E8F5EC] text-[#064E3B]'
                        : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#111827]'
                    }`}
                  >
                    <input
                      type="radio"
                      value="district"
                      {...register('scopeType')}
                      className="h-4 w-4 accent-[#064E3B]"
                    />
                    <span>District-wise Coordinator</span>
                  </label>

                  <label
                    className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                      scopeType === 'state'
                        ? 'border-[#064E3B] bg-[#E8F5EC] text-[#064E3B]'
                        : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#111827]'
                    }`}
                  >
                    <input
                      type="radio"
                      value="state"
                      {...register('scopeType')}
                      className="h-4 w-4 accent-[#064E3B]"
                    />
                    <span>State-wise Coordinator</span>
                  </label>
                </div>
              </fieldset>

              {/* Geography Selection */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vol-state" className="mb-1 block text-sm font-semibold text-[#111827]">
                    State / Union Territory
                  </label>
                  <select
                    id="vol-state"
                    aria-invalid={Boolean(errors.stateId)}
                    {...register('stateId')}
                    className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                  >
                    <option value="">Select state</option>
                    {(statesQuery.data?.data ?? []).map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {errors.stateId && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {errors.stateId.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="vol-district" className="mb-1 block text-sm font-semibold text-[#111827]">
                    District {scopeType === 'state' ? '(Optional)' : ''}
                  </label>
                  <select
                    id="vol-district"
                    disabled={!selectedStateId || districtsQuery.isLoading}
                    {...register('districtId')}
                    className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none disabled:opacity-60"
                  >
                    <option value="">
                      {!selectedStateId
                        ? 'Select a state first'
                        : districtsQuery.isLoading
                          ? 'Loading districts...'
                          : districts.length > 0
                            ? 'Select district (or specify town below)'
                            : 'Specify district / town below'}
                    </option>
                    {districts.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="vol-city" className="mb-1 block text-sm font-semibold text-[#111827]">
                    City / Tehsil / Local District Name
                  </label>
                  <input
                    id="vol-city"
                    type="text"
                    placeholder="e.g. Palanpur, Surat, Bhuj, Himatnagar"
                    {...register('city')}
                    className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="vol-note" className="mb-1 block text-sm font-semibold text-[#111827]">
                  How Can You Help? (Optional)
                </label>
                <textarea
                  id="vol-note"
                  rows={3}
                  placeholder="Share how you can gather verified dates, ground addresses, or programme details for your area..."
                  {...register('experienceNote')}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] p-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] p-3.5 text-sm text-[#111827]">
                  <input
                    type="checkbox"
                    {...register('voluntaryAcknowledged')}
                    aria-invalid={Boolean(errors.voluntaryAcknowledged)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#064E3B]"
                  />
                  <span>
                    I understand this is <strong>voluntary khidmat</strong> (done solely for Sawab and community benefit, with <strong>no salary or financial compensation</strong>).
                  </span>
                </label>
                {errors.voluntaryAcknowledged && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {errors.voluntaryAcknowledged.message}
                  </p>
                )}
              </div>

              {mutation.isError && (
                <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm font-medium text-[#B91C1C]">
                  {(mutation.error as Error)?.message || 'Unable to submit volunteer application'}
                </p>
              )}

              <button
                type="submit"
                disabled={mutation.isPending}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 sm:w-auto"
              >
                <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                <span>{mutation.isPending ? 'Submitting Application...' : 'Submit Volunteer Application'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
