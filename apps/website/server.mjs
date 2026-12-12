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

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function resolveSeoMeta(reqPath) {
  const canonical = `${PUBLIC_SITE_URL}${reqPath}`;
  let title = 'Tablighi Jamaat Ijtema India 2026 | All India Ijtema Dates, Schedule & Venues';
  let description =
    'Find verified Tablighi Jamaat Ijtema dates across India, live bayaan and dua IST schedules, state and district ijtema venues, mashwara updates, and attendee travel guidance.';
  let keywords =
    'Tablighi Jamaat Ijtema, Ijtema India, Tablighi Ijtema 2026, All India Ijtema Dates, State Ijtema Schedule, District Ijtema, Ijtema Bayaan Dua Timings, ijtema.in';
  let ogType = 'website';
  let ogImage = `${PUBLIC_SITE_URL}/images/hero-desktop.jpg`;

  const orgNode = {
    '@type': 'Organization',
    '@id': `${PUBLIC_SITE_URL}/#organization`,
    name: 'Ijtema India',
    url: PUBLIC_SITE_URL,
    logo: `${PUBLIC_SITE_URL}/icons/logo-mark.png`,
    description: 'Centralized All India Tablighi Jamaat Ijtema Information Portal.',
  };

  const websiteNode = {
    '@type': 'WebSite',
    '@id': `${PUBLIC_SITE_URL}/#website`,
    name: 'Ijtema India - Tablighi Jamaat Ijtema Information Portal',
    url: PUBLIC_SITE_URL,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${PUBLIC_SITE_URL}/ijtema?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  let graph = [orgNode, websiteNode];

  try {
    const eventMatch = reqPath.match(/^\/(?:ijtema\/[^/]+\/[^/]+|events)\/([^/?#]+)/);
    if (eventMatch) {
      const resp = await fetch(`${API_ORIGIN}/api/v1/events/${eventMatch[1]}`);
      if (resp.ok) {
        const body = await resp.json();
        const ev = body.data;
        if (ev) {
          title = ev.seo?.metaTitle || `${ev.title} | Tablighi Jamaat Ijtema India`;
          description = ev.seo?.metaDescription || ev.summary || description;
          const stName = typeof ev.state === 'object' ? ev.state?.name : '';
          const dtName = typeof ev.district === 'object' ? ev.district?.name : '';
          keywords = `${ev.title}, Tablighi Jamaat Ijtema ${stName}, ${dtName} Ijtema, ${keywords}`;
          const img = ev.posterUrl || ev.galleryImages?.[0]?.url;
          if (img) {
            ogImage = img.startsWith('http') ? img : `${PUBLIC_SITE_URL}${img}`;
          }
          const eventStatus =
            ev.overrideStatus === 'cancelled'
              ? 'https://schema.org/EventCancelled'
              : ev.overrideStatus === 'postponed'
                ? 'https://schema.org/EventPostponed'
                : 'https://schema.org/EventScheduled';

          graph.push({
            '@type': 'Event',
            name: ev.title,
            description,
            url: canonical,
            image: [ogImage],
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
          });
          graph.push({
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: PUBLIC_SITE_URL },
              { '@type': 'ListItem', position: 2, name: 'All Ijtema', item: `${PUBLIC_SITE_URL}/ijtema` },
              { '@type': 'ListItem', position: 3, name: ev.title, item: canonical },
            ],
          });
        }
      }
    } else if (reqPath === '/ijtema') {
      title = 'All Tablighi Jamaat Ijtema Gatherings in India 2026 | Ijtema India';
      description =
        'Search ongoing, upcoming, and completed Tablighi Jamaat Ijtema gatherings across all Indian states and districts with live IST schedules.';
    } else if (reqPath === '/states') {
      title = 'State-wise Tablighi Jamaat Ijtema Directory India | Ijtema India';
      description =
        'Browse Tablighi Jamaat Ijtema dates, district schedules, and venues across all 36 Indian states and union territories.';
    } else if (reqPath.startsWith('/states/')) {
      const slug = reqPath.replace('/states/', '').split('/')[0];
      const resp = await fetch(`${API_ORIGIN}/api/v1/states/${slug}`);
      if (resp.ok) {
        const body = await resp.json();
        if (body.data?.state) {
          title = `${body.data.state.name} Tablighi Jamaat Ijtema Dates & Venues | Ijtema India`;
          description = `View upcoming, ongoing, and completed Tablighi Jamaat Ijtema dates, districts, and venues in ${body.data.state.name}.`;
          keywords = `${body.data.state.name} Ijtema, Tablighi Jamaat Ijtema ${body.data.state.name}, ${keywords}`;
        }
      }
    } else if (reqPath === '/districts') {
      title = 'District-wise Tablighi Jamaat Ijtema Directory India | Ijtema India';
      description =
        'Find district-level Tablighi Jamaat Ijtema gatherings, bayaan schedules, and markaz/venue directions across India.';
    } else if (reqPath.startsWith('/districts/')) {
      const slug = reqPath.replace('/districts/', '').split('/')[0];
      const resp = await fetch(`${API_ORIGIN}/api/v1/districts/${slug}/events`);
      if (resp.ok) {
        const body = await resp.json();
        if (body.data?.district) {
          title = `${body.data.district.name} District Tablighi Jamaat Ijtema | Ijtema India`;
          description = `Find Tablighi Jamaat Ijtema gatherings, timings, and venue updates in ${body.data.district.name}.`;
        }
      }
    } else if (reqPath === '/calendar') {
      title = 'Tablighi Jamaat Ijtema Calendar 2026 (IST) | Ijtema India';
      description =
        'Monthly calendar of upcoming and ongoing Tablighi Jamaat Ijtema gatherings across India in Indian Standard Time (IST).';
    } else if (reqPath === '/announcements') {
      title = 'Tablighi Jamaat Ijtema Announcements & Venue Notices | Ijtema India';
      description =
        'Read verified venue updates, timing changes, mashwara notices, and transport alerts for Tablighi Jamaat Ijtema gatherings.';
    } else if (reqPath === '/blog') {
      title = 'Tablighi Jamaat Ijtema Guides, Travel Tips & Preparation | Ijtema India';
      description =
        'Practical guides on Tablighi Jamaat Ijtema preparation, packing checklists, senior accessibility, station shuttles, and campus adab.';
    } else if (reqPath.startsWith('/blog/')) {
      const slug = reqPath.replace('/blog/', '').split('/')[0];
      const resp = await fetch(`${API_ORIGIN}/api/v1/blogs/${slug}`);
      if (resp.ok) {
        const body = await resp.json();
        const post = body.data;
        if (post) {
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
            publisher: orgNode,
            mainEntityOfPage: canonical,
          });
        }
      }
    } else if (reqPath === '/faqs') {
      title = 'Tablighi Jamaat Ijtema FAQs (Timings, Stay & Facilities) | Ijtema India';
      description =
        'Answers to common attendee questions about Tablighi Jamaat Ijtema timings, accommodation, wudu, food, medical camps, and transport.';
      const resp = await fetch(`${API_ORIGIN}/api/v1/faqs`);
      if (resp.ok) {
        const body = await resp.json();
        const faqs = Array.isArray(body.data) ? body.data : [];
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
      }
    } else if (reqPath === '/gallery') {
      title = 'Ijtema Campus & Gathering Photo Gallery | Ijtema India';
      description =
        'Browse verified campus layouts, pandal arrangements, and approved photos from Tablighi Jamaat Ijtema gatherings across India.';
    } else if (reqPath === '/guidelines') {
      title = 'Tablighi Jamaat Ijtema Attendee Guidelines & Travel Adab | Ijtema India';
      description =
        'Essential attendee instructions, campus rules, wudu and sanitation guidelines, and arrival advice for Tablighi Jamaat Ijtema.';
    } else if (reqPath === '/contact') {
      title = 'Contact Ijtema India Desk & Submit Gathering Update | Ijtema India';
      description =
        'Reach the Ijtema India information team to submit a state or district Tablighi Jamaat Ijtema notice or enquiry.';
    } else if (reqPath.startsWith('/pages/')) {
      const slug = reqPath.replace('/pages/', '').split('/')[0];
      const resp = await fetch(`${API_ORIGIN}/api/v1/pages/${slug}`);
      if (resp.ok) {
        const body = await resp.json();
        if (body.data) {
          title = body.data.seo?.metaTitle || `${body.data.title} | Ijtema India`;
          description = body.data.summary || description;
        }
      }
    }
  } catch {
    // Fall back to default SEO tags if API is unreachable during SSR
  }

  return `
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

  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(clientDist, { index: false }));

  app.get('*', async (req, res) => {
    try {
      const [headTags, rendered] = await Promise.all([
        resolveSeoMeta(req.path),
        Promise.resolve(render(req.originalUrl)),
      ]);
      const html = template
        .replace(/<title>[\s\S]*?<\/title>/i, '')
        .replace(/<meta\s+name="description"[\s\S]*?\/>/i, '')
        .replace(/<meta\s+name="keywords"[\s\S]*?\/>/i, '')
        .replace('<!--ssr-head-->', headTags)
        .replace('<!--ssr-outlet-->', rendered.html);
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
    } catch (err) {
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(template);
    }
  });

  app.listen(PORT, () => {
    console.log(`Ijtema India SSR Website running at http://localhost:${PORT}`);
  });
}

start();
