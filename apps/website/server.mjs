import express from 'express';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.WEBSITE_PORT || 5173);
const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:5000';
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || `http://localhost:${PORT}`;

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function resolveSeoMeta(reqPath) {
  const canonical = `${PUBLIC_SITE_URL}${reqPath}`;
  let title = 'Ijtema India | All India Ijtema Information Portal';
  let description =
    'Discover upcoming, ongoing, and completed Ijtema gatherings across India with IST dates, timings, venues, and programmes.';
  let jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Ijtema India',
    url: PUBLIC_SITE_URL,
  };

  try {
    const eventMatch = reqPath.match(/^\/(?:ijtema\/[^/]+\/[^/]+|events)\/([^/?#]+)/);
    if (eventMatch) {
      const resp = await fetch(`${API_ORIGIN}/api/v1/events/${eventMatch[1]}`);
      if (resp.ok) {
        const body = await resp.json();
        const ev = body.data;
        if (ev) {
          title = ev.seo?.metaTitle || `${ev.title} | Ijtema India`;
          description = ev.seo?.metaDescription || ev.summary || description;
          jsonLd = {
            '@context': 'https://schema.org',
            '@type': 'Event',
            name: ev.title,
            description,
            startDate: ev.startDateTime,
            endDate: ev.endDateTime,
            location: {
              '@type': 'Place',
              name: ev.venueName,
              address: ev.venueAddress,
            },
          };
        }
      }
    } else if (reqPath.startsWith('/states/')) {
      const slug = reqPath.replace('/states/', '').split('/')[0];
      const resp = await fetch(`${API_ORIGIN}/api/v1/states/${slug}`);
      if (resp.ok) {
        const body = await resp.json();
        if (body.data?.state) {
          title = `${body.data.state.name} Ijtema Gatherings | Ijtema India`;
          description = `View upcoming, ongoing, and completed Ijtema dates and venues in ${body.data.state.name}.`;
        }
      }
    } else if (reqPath.startsWith('/districts/')) {
      const slug = reqPath.replace('/districts/', '').split('/')[0];
      const resp = await fetch(`${API_ORIGIN}/api/v1/districts/${slug}/events`);
      if (resp.ok) {
        const body = await resp.json();
        if (body.data?.district) {
          title = `${body.data.district.name} District Ijtema | Ijtema India`;
          description = `Find Ijtema gatherings and venue updates in ${body.data.district.name}.`;
        }
      }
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
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:site_name" content="Ijtema India" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <link rel="alternate" hreflang="en" href="${escapeHtml(canonical)}" />
    <link rel="alternate" hreflang="hi" href="${escapeHtml(canonical)}" />
    <link rel="alternate" hreflang="gu" href="${escapeHtml(canonical)}" />
    <link rel="alternate" hreflang="ur" href="${escapeHtml(canonical)}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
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
