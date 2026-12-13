import express from 'express';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.WEBSITE_PORT || 5173);
const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:5000';
const PUBLIC_SITE_URL = (process.env.PUBLIC_SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');

const DEFAULT_KEYWORDS =
  'Tablighi Jamaat Ijtema, Ijtema India, Tablighi Ijtema 2026, All India Ijtema Dates, State Ijtema Schedule, District Ijtema, Ijtema Bayaan Dua Timings, ijtema.in';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchApiJson(apiPath) {
  try {
    const resp = await fetch(`${API_ORIGIN}/api/v1${apiPath}`);
    if (resp.status === 404) {
      return { ok: false, status: 404, data: null };
    }
    if (!resp.ok) {
      return { ok: false, status: resp.status, data: null };
    }
    const body = await resp.json();
    return { ok: true, status: 200, data: body?.data ?? null };
  } catch {
    return { ok: false, status: 503, data: null };
  }
}

function buildOrgAndBaseGraph(settings) {
  const contactEmail = settings?.contactEmail || 'info@ijtema.in';
  const contactPhone = settings?.contactPhone || '+91-70691-82990';
  const addressStr = settings?.address || 'Ijtema India Information Desk, New Delhi, India';

  const sameAs = Array.from(
    new Set(
      [
        settings?.socialLinks?.youtube,
        settings?.socialLinks?.whatsapp,
        settings?.socialLinks?.telegram,
        'https://github.com/Spaceontechnology/Ijtema',
      ].filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u)),
    ),
  );

  const orgNode = {
    '@type': 'Organization',
    '@id': `${PUBLIC_SITE_URL}/#organization`,
    name: settings?.siteName || 'Ijtema India',
    url: PUBLIC_SITE_URL,
    logo: `${PUBLIC_SITE_URL}/icons/logo-mark.png`,
    description:
      settings?.footerDescription ||
      'Centralized All India Tablighi Jamaat Ijtema Information Portal for verified dates, IST schedules, and venues.',
    email: contactEmail,
    telephone: contactPhone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: addressStr,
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

  const websiteNode = {
    '@type': 'WebSite',
    '@id': `${PUBLIC_SITE_URL}/#website`,
    name: 'Ijtema India - Tablighi Jamaat Ijtema Information Portal',
    url: PUBLIC_SITE_URL,
    publisher: { '@id': `${PUBLIC_SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${PUBLIC_SITE_URL}/ijtema?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return { orgNode, websiteNode, contactEmail, contactPhone, addressStr };
}

function eventToSchema(ev, ogFallback) {
  const stName = typeof ev.state === 'object' ? ev.state?.name : '';
  const dtName = typeof ev.district === 'object' ? ev.district?.name : '';
  const stSlug = typeof ev.state === 'object' ? ev.state?.slug : 'india';
  const dtSlug = typeof ev.district === 'object' ? ev.district?.slug : 'district';
  const img = ev.posterUrl || ev.galleryImages?.[0]?.url;
  const eventImage = img
    ? img.startsWith('http')
      ? img
      : `${PUBLIC_SITE_URL}${img}`
    : ogFallback;

  const eventStatus =
    ev.overrideStatus === 'cancelled'
      ? 'https://schema.org/EventCancelled'
      : ev.overrideStatus === 'postponed'
        ? 'https://schema.org/EventPostponed'
        : 'https://schema.org/EventScheduled';

  return {
    '@type': 'Event',
    name: ev.title,
    description: ev.seo?.metaDescription || ev.summary,
    url: `${PUBLIC_SITE_URL}/ijtema/${stSlug}/${dtSlug}/${ev.slug}`,
    image: [eventImage],
    startDate: ev.startDateTime,
    endDate: ev.endDateTime,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus,
    organizer: {
      '@type': 'Organization',
      name: ev.organizerName || 'Tablighi Jamaat Local Mashwara Desk',
      url: PUBLIC_SITE_URL,
    },
    location: {
      '@type': 'Place',
      name: ev.venueName,
      address: {
        '@type': 'PostalAddress',
        streetAddress: ev.venueAddress,
        addressLocality: dtName || undefined,
        addressRegion: stName || undefined,
        addressCountry: 'IN',
      },
    },
  };
}

async function resolveRoutePayload(reqPath) {
  const normalizedPath = reqPath === '/' ? '/' : reqPath.replace(/\/+$/, '');
  const canonical = `${PUBLIC_SITE_URL}${normalizedPath}`;
  let statusCode = 200;
  let robots = 'index, follow, max-image-preview:large, max-snippet:-1';
  let title = 'Tablighi Jamaat Ijtema India 2026 | All India Ijtema Dates, Schedule & Venues';
  let description =
    'Find verified Tablighi Jamaat Ijtema dates across India, live bayaan and dua IST schedules, state and district ijtema venues, mashwara updates, and attendee travel guidance.';
  let keywords = DEFAULT_KEYWORDS;
  let ogType = 'website';
  let ogImage = `${PUBLIC_SITE_URL}/images/hero-desktop.jpg`;

  const settingsRes = await fetchApiJson('/settings/public');
  const { orgNode, websiteNode, contactEmail, contactPhone, addressStr } = buildOrgAndBaseGraph(
    settingsRes.data,
  );
  const graph = [orgNode, websiteNode];
  let markdown = '';

  const eventMatch = normalizedPath.match(/^\/(?:ijtema\/[^/]+\/[^/]+|events)\/([^/?#]+)$/);
  if (normalizedPath === '/') {
    const [homeRes, faqsRes] = await Promise.all([fetchApiJson('/home'), fetchApiJson('/faqs')]);
    const home = homeRes.data;
    const faqs = Array.isArray(faqsRes.data) ? faqsRes.data : [];
    const ongoing = home?.ongoingEvents ?? [];
    const upcoming = home?.upcomingEvents ?? [];
    const blogs = home?.blogs ?? [];
    const announcements = home?.announcements ?? [];

    graph.push({
      '@type': 'Service',
      name: 'All India Tablighi Jamaat Ijtema Schedule & Venue Directory',
      serviceType: 'Community Event Information Portal',
      provider: { '@id': `${PUBLIC_SITE_URL}/#organization` },
      areaServed: { '@type': 'Country', name: 'India' },
      url: PUBLIC_SITE_URL,
      description,
    });
    graph.push({
      '@type': 'CollectionPage',
      name: title,
      url: canonical,
      description,
    });
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: PUBLIC_SITE_URL }],
    });

    for (const ev of [...ongoing, ...upcoming].slice(0, 6)) {
      graph.push(eventToSchema(ev, ogImage));
    }
    for (const post of blogs.slice(0, 3)) {
      graph.push({
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        datePublished: post.publishedAt || post.createdAt,
        author: { '@type': 'Person', name: post.authorName || 'Ijtema India Desk' },
        publisher: { '@id': `${PUBLIC_SITE_URL}/#organization` },
        url: `${PUBLIC_SITE_URL}/blog/${post.slug}`,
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

    const mdLines = [
      `# Tablighi Jamaat Ijtema India 2026 (${PUBLIC_SITE_URL})`,
      '',
      `> ${description}`,
      '',
      `Contact: [${contactEmail}](mailto:${contactEmail}) | [${contactPhone}](tel:${contactPhone.replace(/\s+/g, '')}) | ${addressStr}`,
      '',
      '## Navigation',
      `- [Home](${PUBLIC_SITE_URL}/)`,
      `- [All Ijtema](${PUBLIC_SITE_URL}/ijtema)`,
      `- [Calendar](${PUBLIC_SITE_URL}/calendar)`,
      `- [Announcements](${PUBLIC_SITE_URL}/announcements)`,
      `- [Blog & Guides](${PUBLIC_SITE_URL}/blog)`,
      `- [Contact](${PUBLIC_SITE_URL}/contact)`,
      '',
    ];

    if (ongoing.length > 0) {
      mdLines.push('## Ongoing Ijtema Now');
      for (const ev of ongoing) {
        const stSlug = ev.state?.slug || 'india';
        const dtSlug = ev.district?.slug || 'district';
        mdLines.push(
          `- [${ev.title}](${PUBLIC_SITE_URL}/ijtema/${stSlug}/${dtSlug}/${ev.slug}) - ${ev.venueName}, ${ev.state?.name || ''} (${ev.summary})`,
        );
      }
      mdLines.push('');
    }

    if (upcoming.length > 0) {
      mdLines.push('## Upcoming Ijtema Gatherings');
      for (const ev of upcoming) {
        const stSlug = ev.state?.slug || 'india';
        const dtSlug = ev.district?.slug || 'district';
        mdLines.push(
          `- [${ev.title}](${PUBLIC_SITE_URL}/ijtema/${stSlug}/${dtSlug}/${ev.slug}) - ${ev.venueName}, ${ev.state?.name || ''} (${ev.summary})`,
        );
      }
      mdLines.push('');
    }

    if (announcements.length > 0) {
      mdLines.push('## Announcements');
      for (const a of announcements.slice(0, 5)) {
        mdLines.push(`- **${a.title}**: ${a.message || ''}`);
      }
      mdLines.push('');
    }

    if (blogs.length > 0) {
      mdLines.push('## Ijtema Guides & Articles');
      for (const b of blogs) {
        mdLines.push(`- [${b.title}](${PUBLIC_SITE_URL}/blog/${b.slug}) - ${b.excerpt}`);
      }
    }

    markdown = mdLines.join('\n');
  } else if (eventMatch) {
    const evRes = await fetchApiJson(`/events/${encodeURIComponent(eventMatch[1])}`);
    if (evRes.status === 404 || (evRes.ok && !evRes.data)) {
      statusCode = 404;
    } else if (evRes.data) {
      const ev = evRes.data;
      title = ev.seo?.metaTitle || `${ev.title} | Tablighi Jamaat Ijtema India`;
      description = ev.seo?.metaDescription || ev.summary || description;
      const stName = typeof ev.state === 'object' ? ev.state?.name : '';
      const dtName = typeof ev.district === 'object' ? ev.district?.name : '';
      keywords = `${ev.title}, Tablighi Jamaat Ijtema ${stName}, ${dtName} Ijtema, ${keywords}`;
      const img = ev.posterUrl || ev.galleryImages?.[0]?.url;
      if (img) {
        ogImage = img.startsWith('http') ? img : `${PUBLIC_SITE_URL}${img}`;
      }
      graph.push(eventToSchema(ev, ogImage));
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: PUBLIC_SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'All Ijtema', item: `${PUBLIC_SITE_URL}/ijtema` },
          { '@type': 'ListItem', position: 3, name: ev.title, item: canonical },
        ],
      });
      markdown = [
        `# ${ev.title}`,
        '',
        `> ${description}`,
        '',
        `- **Status**: ${ev.computedStatus?.lifecycleStatus || ev.publicationStatus}`,
        `- **Venue**: ${ev.venueName}, ${ev.venueAddress}`,
        `- **Start (UTC)**: ${ev.startDateTime}`,
        `- **End (UTC)**: ${ev.endDateTime}`,
        `- **Organizer**: ${ev.organizerName}`,
        '',
        ev.description || '',
      ].join('\n');
    }
  } else if (normalizedPath === '/ijtema') {
    title = 'All Tablighi Jamaat Ijtema Gatherings in India 2026 | Ijtema India';
    description =
      'Search ongoing, upcoming, and completed Tablighi Jamaat Ijtema gatherings across all Indian states and districts with live IST schedules.';
    const evRes = await fetchApiJson('/events?limit=25');
    const items = Array.isArray(evRes.data) ? evRes.data : [];
    graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
    for (const ev of items.slice(0, 8)) graph.push(eventToSchema(ev, ogImage));
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      ...items.map(
        (ev) =>
          `- [${ev.title}](${PUBLIC_SITE_URL}/ijtema/${ev.state?.slug || 'india'}/${ev.district?.slug || 'district'}/${ev.slug}) - ${ev.venueName}`,
      ),
    ].join('\n');
  } else if (normalizedPath === '/states') {
    title = 'State-wise Tablighi Jamaat Ijtema Directory India | Ijtema India';
    description =
      'Browse Tablighi Jamaat Ijtema dates, district schedules, and venues across all 36 Indian states and union territories.';
    const stRes = await fetchApiJson('/states');
    const states = Array.isArray(stRes.data) ? stRes.data : [];
    graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      ...states.map((s) => `- [${s.name}](${PUBLIC_SITE_URL}/states/${s.slug})`),
    ].join('\n');
  } else if (/^\/states\/[^/]+$/.test(normalizedPath)) {
    const slug = normalizedPath.slice('/states/'.length);
    const stRes = await fetchApiJson(`/states/${encodeURIComponent(slug)}`);
    if (stRes.status === 404 || (stRes.ok && !stRes.data?.state)) {
      statusCode = 404;
    } else if (stRes.data?.state) {
      const { state, events = [] } = stRes.data;
      title = `${state.name} Tablighi Jamaat Ijtema Dates & Venues | Ijtema India`;
      description = `View upcoming, ongoing, and completed Tablighi Jamaat Ijtema dates, districts, and venues in ${state.name}.`;
      keywords = `${state.name} Ijtema, Tablighi Jamaat Ijtema ${state.name}, ${keywords}`;
      graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
      for (const ev of events.slice(0, 6)) graph.push(eventToSchema(ev, ogImage));
      markdown = [
        `# ${title}`,
        '',
        `> ${description}`,
        '',
        ...events.map((ev) => `- **${ev.title}** - ${ev.venueName}`),
      ].join('\n');
    }
  } else if (normalizedPath === '/districts') {
    title = 'District-wise Tablighi Jamaat Ijtema Directory India | Ijtema India';
    description =
      'Find district-level Tablighi Jamaat Ijtema gatherings, bayaan schedules, and markaz/venue directions across India.';
    graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
    markdown = `# ${title}\n\n> ${description}\n`;
  } else if (/^\/districts\/[^/]+$/.test(normalizedPath)) {
    const slug = normalizedPath.slice('/districts/'.length);
    const dtRes = await fetchApiJson(`/districts/${encodeURIComponent(slug)}/events`);
    if (dtRes.status === 404 || (dtRes.ok && !dtRes.data?.district)) {
      statusCode = 404;
    } else if (dtRes.data?.district) {
      const { district, events = [] } = dtRes.data;
      title = `${district.name} District Tablighi Jamaat Ijtema | Ijtema India`;
      description = `Find Tablighi Jamaat Ijtema gatherings, timings, and venue updates in ${district.name}.`;
      graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
      markdown = [
        `# ${title}`,
        '',
        `> ${description}`,
        '',
        ...events.map((ev) => `- **${ev.title}** - ${ev.venueName}`),
      ].join('\n');
    }
  } else if (normalizedPath === '/calendar') {
    title = 'Tablighi Jamaat Ijtema Calendar 2026 (IST) | Ijtema India';
    description =
      'Monthly calendar of upcoming and ongoing Tablighi Jamaat Ijtema gatherings across India in Indian Standard Time (IST).';
    graph.push({ '@type': 'WebPage', name: title, url: canonical, description });
    markdown = `# ${title}\n\n> ${description}\n`;
  } else if (normalizedPath === '/announcements') {
    title = 'Tablighi Jamaat Ijtema Announcements & Venue Notices | Ijtema India';
    description =
      'Read verified venue updates, timing changes, mashwara notices, and transport alerts for Tablighi Jamaat Ijtema gatherings.';
    const annRes = await fetchApiJson('/announcements');
    const items = Array.isArray(annRes.data) ? annRes.data : [];
    graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      ...items.map((a) => `- **${a.title}**: ${a.message || ''}`),
    ].join('\n');
  } else if (normalizedPath === '/blog') {
    title = 'Tablighi Jamaat Ijtema Guides, Travel Tips & Preparation | Ijtema India';
    description =
      'Practical guides on Tablighi Jamaat Ijtema preparation, packing checklists, senior accessibility, station shuttles, and campus adab.';
    const blogRes = await fetchApiJson('/blogs');
    const posts = Array.isArray(blogRes.data) ? blogRes.data : [];
    graph.push({ '@type': 'Blog', name: title, url: canonical, description });
    for (const p of posts.slice(0, 6)) {
      graph.push({
        '@type': 'BlogPosting',
        headline: p.title,
        description: p.excerpt,
        datePublished: p.publishedAt || p.createdAt,
        author: { '@type': 'Person', name: p.authorName || 'Ijtema India Desk' },
        url: `${PUBLIC_SITE_URL}/blog/${p.slug}`,
      });
    }
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      ...posts.map((p) => `- [${p.title}](${PUBLIC_SITE_URL}/blog/${p.slug}) - ${p.excerpt}`),
    ].join('\n');
  } else if (/^\/blog\/[^/]+$/.test(normalizedPath)) {
    const slug = normalizedPath.slice('/blog/'.length);
    const blogRes = await fetchApiJson(`/blogs/${encodeURIComponent(slug)}`);
    if (blogRes.status === 404 || (blogRes.ok && !blogRes.data)) {
      statusCode = 404;
    } else if (blogRes.data) {
      const post = blogRes.data;
      ogType = 'article';
      title = post.seo?.metaTitle || `${post.title} | Ijtema India`;
      description = post.seo?.metaDescription || post.excerpt || description;
      if (post.coverImageUrl) {
        ogImage = post.coverImageUrl.startsWith('http')
          ? post.coverImageUrl
          : `${PUBLIC_SITE_URL}${post.coverImageUrl}`;
      }
      graph.push({
        '@type': 'BlogPosting',
        headline: post.title,
        description,
        image: [ogImage],
        datePublished: post.publishedAt || post.createdAt,
        dateModified: post.updatedAt || post.publishedAt || post.createdAt,
        author: { '@type': 'Person', name: post.authorName || 'Ijtema India Editorial Desk' },
        publisher: { '@id': `${PUBLIC_SITE_URL}/#organization` },
        mainEntityOfPage: canonical,
      });
      markdown = `# ${post.title}\n\n> ${description}\n\n${post.content || ''}`;
    }
  } else if (normalizedPath === '/faqs') {
    title = 'Tablighi Jamaat Ijtema FAQs (Timings, Stay & Facilities) | Ijtema India';
    description =
      'Answers to common attendee questions about Tablighi Jamaat Ijtema timings, accommodation, wudu, food, medical camps, and transport.';
    const faqRes = await fetchApiJson('/faqs');
    const faqs = Array.isArray(faqRes.data) ? faqRes.data : [];
    if (faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.slice(0, 20).map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      });
    }
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      ...faqs.flatMap((f) => [`## ${f.question}`, '', f.answer, '']),
    ].join('\n');
  } else if (normalizedPath === '/gallery') {
    title = 'Ijtema Campus & Gathering Photo Gallery | Ijtema India';
    description =
      'Browse verified campus layouts, pandal arrangements, and approved photos from Tablighi Jamaat Ijtema gatherings across India.';
    graph.push({ '@type': 'CollectionPage', name: title, url: canonical, description });
    markdown = `# ${title}\n\n> ${description}\n`;
  } else if (normalizedPath === '/guidelines' || normalizedPath === '/about') {
    const slug = normalizedPath === '/guidelines' ? 'guidelines' : 'about-us';
    const pgRes = await fetchApiJson(`/pages/${slug}`);
    title =
      normalizedPath === '/guidelines'
        ? 'Tablighi Jamaat Ijtema Attendee Guidelines & Travel Adab | Ijtema India'
        : 'About Ijtema India | All India Tablighi Jamaat Portal';
    description = pgRes.data?.summary || description;
    graph.push({ '@type': 'WebPage', name: title, url: canonical, description });
    markdown = `# ${pgRes.data?.title || title}\n\n> ${description}\n\n${pgRes.data?.content || ''}`;
  } else if (normalizedPath === '/volunteer') {
    title = 'Join as a State or District Volunteer (Khidmat) | Ijtema India';
    description =
      'Volunteer state-wise or district-wise to collect and keep verified Tablighi Jamaat Ijtema dates, timings, and venue details accurate for the community for Sawab, without salary.';
    graph.push({ '@type': 'WebPage', name: title, url: canonical, description });
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      '- Scope: State-wise or District-wise coordination',
      '- Compensation: Voluntary khidmat for Sawab only (no salary)',
      `- Register online: [Volunteer Form](${PUBLIC_SITE_URL}/volunteer)`,
    ].join('\n');
  } else if (normalizedPath === '/contact') {
    title = 'Contact Ijtema India Desk & Submit Gathering Update | Ijtema India';
    description =
      'Reach the Ijtema India information team to submit a state or district Tablighi Jamaat Ijtema notice or enquiry.';
    graph.push({ '@type': 'ContactPage', name: title, url: canonical, description });
    markdown = [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      `- Email: [${contactEmail}](mailto:${contactEmail})`,
      `- Phone: [${contactPhone}](tel:${contactPhone.replace(/\s+/g, '')})`,
      `- Address: ${addressStr}`,
    ].join('\n');
  } else if (/^\/pages\/[^/]+$/.test(normalizedPath)) {
    const slug = normalizedPath.slice('/pages/'.length);
    const pgRes = await fetchApiJson(`/pages/${encodeURIComponent(slug)}`);
    if (pgRes.status === 404 || (pgRes.ok && !pgRes.data)) {
      statusCode = 404;
    } else if (pgRes.data) {
      title = pgRes.data.seo?.metaTitle || `${pgRes.data.title} | Ijtema India`;
      description = pgRes.data.summary || description;
      graph.push({ '@type': 'WebPage', name: title, url: canonical, description });
      markdown = `# ${pgRes.data.title}\n\n> ${description}\n\n${pgRes.data.content || ''}`;
    }
  } else {
    statusCode = 404;
  }

  if (statusCode === 404) {
    robots = 'noindex, nofollow';
    title = '404 Page Not Found | Ijtema India';
    description = 'The requested page could not be found on Ijtema India.';
    markdown = `# 404 - Page Not Found\n\nThe requested URL \`${normalizedPath}\` does not exist on ${PUBLIC_SITE_URL}.\n\n- [Return to Home](${PUBLIC_SITE_URL}/)\n- [Browse All Ijtema](${PUBLIC_SITE_URL}/ijtema)\n`;
  }

  const headTags = `
    <meta name="robots" content="${robots}" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="keywords" content="${escapeHtml(keywords)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:site_name" content="Ijtema India" />
    <meta property="og:locale" content="en_IN" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <link rel="alternate" hreflang="en" href="${escapeHtml(canonical)}" />
    <link rel="alternate" hreflang="hi" href="${escapeHtml(canonical)}" />
    <link rel="alternate" hreflang="gu" href="${escapeHtml(canonical)}" />
    <link rel="alternate" hreflang="ur" href="${escapeHtml(canonical)}" />
    <script id="ijtema-seo-ld" type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    })}</script>
  `;

  return { statusCode, canonical, headTags, markdown };
}

function proxyToApi(req, res) {
  const target = new URL(req.originalUrl, API_ORIGIN);
  const client = target.protocol === 'https:' ? https : http;
  const headers = { ...req.headers, host: target.host };

  const proxyReq = client.request(
    target,
    { method: req.method, headers },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    },
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.status(502).json({
        success: false,
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'Backend API service is temporarily unavailable',
      });
    }
  });

  req.pipe(proxyReq, { end: true });
}

async function start() {
  const app = express();
  const clientDist = path.resolve(__dirname, 'dist/client');
  const template = await fs.readFile(path.join(clientDist, 'index.html'), 'utf-8');
  const { render } = await import('./dist/server/entry-server.js');

  app.use('/api', proxyToApi);
  app.use('/uploads', proxyToApi);
  app.get('/sitemap.xml', proxyToApi);
  app.get('/robots.txt', proxyToApi);
  app.get('/llms.txt', proxyToApi);
  app.use('/.well-known/mcp', proxyToApi);

  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(clientDist, { index: false }));

  app.get('*', async (req, res) => {
    try {
      const payload = await resolveRoutePayload(req.path);
      res.setHeader(
        'Link',
        `<${PUBLIC_SITE_URL}/llms.txt>; rel="alternate"; type="text/plain", <${payload.canonical}>; rel="alternate"; type="text/markdown", <${PUBLIC_SITE_URL}/.well-known/mcp/server-card.json>; rel="describedby"; type="application/json"`,
      );
      res.setHeader('Vary', 'Accept');

      const accept = String(req.headers.accept || '');
      if (accept.includes('text/markdown')) {
        res
          .status(payload.statusCode)
          .setHeader('Content-Type', 'text/markdown; charset=utf-8')
          .send(payload.markdown);
        return;
      }

      const rendered = render(req.originalUrl);
      const html = template
        .replace(/<meta\s+name="robots"[\s\S]*?\/>/i, '')
        .replace(/<title>[\s\S]*?<\/title>/i, '')
        .replace(/<meta\s+name="description"[\s\S]*?\/>/i, '')
        .replace(/<meta\s+name="keywords"[\s\S]*?\/>/i, '')
        .replace('<!--ssr-head-->', payload.headTags)
        .replace('<!--ssr-outlet-->', rendered.html);
      res
        .status(payload.statusCode)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .send(html);
    } catch {
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(template);
    }
  });

  app.listen(PORT, () => {
    console.log(`Ijtema India SSR Website running at http://localhost:${PORT}`);
  });
}

start();
