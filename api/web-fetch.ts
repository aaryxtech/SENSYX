import dns from 'node:dns/promises';
import net from 'node:net';
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as cheerio from 'cheerio';

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => VercelRes;
}

const MAX_HTML_FETCH_BYTES = 2 * 1024 * 1024;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  if (typeof (res as VercelRes).status === 'function' && typeof (res as VercelRes).json === 'function') {
    (res as VercelRes).status(status).json(payload);
    return;
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    const [a, b] = normalized.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIPv4(mapped)) return isPrivateIp(mapped);
    }
    return false;
  }
  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format. Please include https:// or http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials are not allowed.');
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new Error('Only standard web ports (80 and 443) are allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    throw new Error('Local and internal network addresses cannot be accessed.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Private and loopback IP addresses cannot be accessed.');
    return parsed;
  }

  let lookups: Array<{ address: string }>;
  try {
    lookups = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Could not resolve that domain name.');
  }
  if (!lookups.length || lookups.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('Target domain resolves to a restricted network address.');
  }
  return parsed;
}

async function safeFetchHtml(initialUrl: string): Promise<{ finalUrl: string; html: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 4; hop++) {
    const valid = await validateExternalUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);
    let response: globalThis.Response;
    try {
      response = await fetch(valid.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'SONNIXX-Accessibility-Reader/1.0',
          Accept: 'text/html,text/plain;q=0.9,*/*;q=0.1',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new Error('Redirect response missing target location.');
      currentUrl = new URL(location, valid).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`Website responded with status ${response.status}.`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      throw new Error('That URL does not point to a readable HTML or text webpage.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      return { finalUrl: valid.toString(), html: text.slice(0, MAX_HTML_FETCH_BYTES) };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_HTML_FETCH_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const merged = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf-8');
    return { finalUrl: valid.toString(), html: merged };
  }
  throw new Error('Too many redirects while fetching webpage.');
}

function sanitizeHref(raw: string | undefined, baseUrl: string): string | null {
  if (!raw) return null;
  try {
    const resolved = new URL(raw, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readBody(req);
    const { url, includeHtml = false } = body as { url?: string; includeHtml?: boolean };
    if (typeof url !== 'string' || !url.trim()) {
      sendJson(res, 400, { error: 'Please enter a valid webpage URL.', code: 'INVALID_URL' });
      return;
    }

    const { finalUrl, html } = await safeFetchHtml(url);
    const $ = cheerio.load(html);
    $('script, style, noscript, svg, template, iframe').remove();

    const pageTitle = $('title').first().text().replace(/\s+/g, ' ').trim() || finalUrl;
    const htmlLang = ($('html').attr('lang') || '').trim();

    const headings: Array<{ level: number; text: string }> = [];
    $('h1, h2, h3, h4, h5, h6').each((_, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (text) {
        const level = Number(el.tagName.replace('h', '')) || 2;
        headings.push({ level, text: text.slice(0, 220) });
      }
    });

    const links: Array<{ text: string; href: string }> = [];
    const seenLinks = new Set<string>();
    $('a[href]').each((_, el) => {
      const href = sanitizeHref($(el).attr('href'), finalUrl);
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (href && !seenLinks.has(href) && links.length < 60) {
        seenLinks.add(href);
        links.push({ text: text.slice(0, 140) || href, href });
      }
    });

    const images: Array<{ src: string | null; alt: string; hasAlt: boolean }> = [];
    $('img').each((_, el) => {
      if (images.length >= 60) return;
      const rawAlt = $(el).attr('alt');
      const hasAlt = typeof rawAlt === 'string' && rawAlt.trim().length > 0;
      images.push({
        src: sanitizeHref($(el).attr('src'), finalUrl),
        alt: (rawAlt || '').trim().slice(0, 200),
        hasAlt,
      });
    });

    const textBlocks: string[] = [];
    const mainContainer = $('main, article, [role="main"]').first();
    const targetRoot = mainContainer.length ? mainContainer : $('body');
    targetRoot.find('h1, h2, h3, h4, p, li, blockquote').each((_, el) => {
      const t = $(el).text().replace(/\s+/g, ' ').trim();
      if (t && t.length > 2) textBlocks.push(t);
    });
    const mainText = (textBlocks.join('\n\n') || $('body').text().replace(/\s+/g, ' ').trim()).slice(0, 35_000);

    const issues: Array<{
      id: string;
      severity: 'critical' | 'serious' | 'moderate' | 'minor';
      wcag: string;
      element: string;
      explanation: string;
      suggestion: string;
    }> = [];

    if (!htmlLang) {
      issues.push({
        id: 'html-has-lang',
        severity: 'serious',
        wcag: '3.1.1 Language of Page (A)',
        element: '<html>',
        explanation: 'The root document element does not specify a lang attribute.',
        suggestion: 'Add a valid language code such as <html lang="en"> so reading tools pronounce content accurately.',
      });
    }

    if (!pageTitle || pageTitle === finalUrl) {
      issues.push({
        id: 'document-title',
        severity: 'moderate',
        wcag: '2.4.2 Page Titled (A)',
        element: '<title>',
        explanation: 'The page is missing a descriptive <title> element.',
        suggestion: 'Add a concise, descriptive page title inside <head>.',
      });
    }

    let missingAltCount = 0;
    $('img').each((_, el) => {
      const alt = $(el).attr('alt');
      const ariaHidden = $(el).attr('aria-hidden');
      const role = $(el).attr('role');
      if (alt === undefined && ariaHidden !== 'true' && role !== 'presentation') {
        missingAltCount++;
        if (missingAltCount <= 8) {
          issues.push({
            id: `img-alt-${missingAltCount}`,
            severity: 'critical',
            wcag: '1.1.1 Non-text Content (A)',
            element: `<img src="${String($(el).attr('src') || 'image').slice(0, 80)}">`,
            explanation: 'Image is missing an alt attribute.',
            suggestion: 'Provide meaningful alt text describing the image, or alt="" if purely decorative.',
          });
        }
      }
    });

    let prevLevel = 0;
    for (const h of headings) {
      if (prevLevel > 0 && h.level > prevLevel + 1) {
        issues.push({
          id: `heading-order-${h.level}`,
          severity: 'moderate',
          wcag: '1.3.1 Info and Relationships (A)',
          element: `<h${h.level}>${h.text.slice(0, 60)}</h${h.level}>`,
          explanation: `Heading level skipped from H${prevLevel} to H${h.level}.`,
          suggestion: `Use <h${prevLevel + 1}> to preserve a logical reading outline.`,
        });
      }
      prevLevel = h.level;
    }

    let unlabeledFormCount = 0;
    $('input, select, textarea').each((_, el) => {
      const type = ($(el).attr('type') || 'text').toLowerCase();
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return;
      const id = $(el).attr('id');
      const hasFor = id ? $(`label[for="${id.replace(/"/g, '')}"]`).length > 0 : false;
      const hasWrap = $(el).closest('label').length > 0;
      const hasAria = Boolean($(el).attr('aria-label') || $(el).attr('aria-labelledby') || $(el).attr('title'));
      if (!hasFor && !hasWrap && !hasAria) {
        unlabeledFormCount++;
        if (unlabeledFormCount <= 6) {
          issues.push({
            id: `label-${unlabeledFormCount}`,
            severity: 'critical',
            wcag: '1.3.1 / 4.1.2 Form Labels (A)',
            element: `<${el.tagName} type="${type}" name="${String($(el).attr('name') || '').slice(0, 40)}">`,
            explanation: 'Form control lacks a programmatically associated label.',
            suggestion: 'Associate a <label for="id"> element or provide an explicit aria-label.',
          });
        }
      }
    });

    let emptyInteractiveCount = 0;
    $('a, button').each((_, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      const aria = ($(el).attr('aria-label') || $(el).attr('title') || '').trim();
      const imgAlt = ($(el).find('img[alt]').first().attr('alt') || '').trim();
      if (!text && !aria && !imgAlt) {
        emptyInteractiveCount++;
        if (emptyInteractiveCount <= 6) {
          issues.push({
            id: `interactive-name-${emptyInteractiveCount}`,
            severity: 'serious',
            wcag: '2.4.4 / 4.1.2 Link & Button Name (A)',
            element: `<${el.tagName}>`,
            explanation: `Interactive <${el.tagName}> has no visible text or accessible name.`,
            suggestion: 'Add concise visible text or an aria-label describing its action.',
          });
        }
      }
    });

    let safeHtmlSnippet: string | undefined;
    if (includeHtml) {
      $('*').each((_, el) => {
        const attribs = (el as { attribs?: Record<string, string> }).attribs || {};
        for (const key of Object.keys(attribs)) {
          if (key.toLowerCase().startsWith('on')) $(el).removeAttr(key);
        }
      });
      safeHtmlSnippet = ($('body').html() || '').slice(0, 120_000);
    }

    sendJson(res, 200, {
      url: finalUrl,
      title: pageTitle,
      lang: htmlLang || null,
      headings: headings.slice(0, 50),
      links,
      images,
      text: mainText,
      stats: {
        headingCount: headings.length,
        linkCount: links.length,
        imageCount: images.length,
        missingAltCount,
        unlabeledFormCount,
        emptyInteractiveCount,
      },
      issues,
      safeHtmlSnippet,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unable to fetch that webpage.';
    sendJson(res, 400, { error: msg, code: 'FETCH_FAILED' });
  }
}
