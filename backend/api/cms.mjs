import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const PUBLIC_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin'
};
const contentFile = fileURLToPath(new URL('../../frontend/jamia-cms.json', import.meta.url));
const latestFile = fileURLToPath(new URL('../../frontend/jamia-live.json', import.meta.url));
const uploadDir = fileURLToPath(new URL('../../frontend/uploads/', import.meta.url));
const defaultContent = { version: 1, theme: {}, pages: {} };
const json = (body, status = 200, extra = {}) => Response.json(body, {
  status,
  headers: { ...PUBLIC_HEADERS, ...extra }
});
const error = (message, status = 400) => json({ ok: false, message }, status);

const parseJson = async (request, max = 6_000_000) => {
  const length = Number(request.headers.get('content-length'));
  if (Number.isFinite(length) && length > max) throw new Error('Request too large');
  const text = await request.text();
  if (text.length > max) throw new Error('Request too large');
  return JSON.parse(text);
};

const passwordMatches = (input, expected) => {
  if (typeof input !== 'string' || !expected) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const sessionSecret = () => process.env.JAMIA_ADMIN_SESSION_SECRET || process.env.JAMIA_ADMIN_PASSWORD || '';
const cookieName = (request) => new URL(request.url).protocol === 'https:' ? '__Host-jamia-admin-session' : 'jamia-admin-session';
const getCookie = (request, name) => {
  const values = (request.headers.get('cookie') || '').split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${name}=`));
  return values.length === 1 ? values[0].slice(name.length + 1) : null;
};
const sign = (payload) => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
};
const verify = (token) => {
  if (typeof token !== 'string' || token.length > 1000) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  const expected = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  const actual = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return payload?.role === 'admin' && payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
};
const authenticated = (request) => Boolean(sessionSecret() && verify(getCookie(request, cookieName(request))));
const sessionCookie = (request, value, maxAge) => {
  const name = cookieName(request);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Strict${secure}; Max-Age=${maxAge}`;
};

const readLocalContent = async () => {
  try {
    return JSON.parse(await readFile(contentFile, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return defaultContent;
    throw error;
  }
};
const readContent = async () => {
  const url = process.env.JAMIA_CMS_BLOB_URL;
  if (url) {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('CMS storage read failed');
    return await response.json();
  }
  if (process.env.VERCEL_ENV === 'production') throw new Error('CMS storage is not configured');
  return readLocalContent();
};

const readLatestUpdates = async () => {
  const content = await readContent();
  if (content?.latestUpdates && Array.isArray(content.latestUpdates.announcements)) {
    return content.latestUpdates;
  }
  try {
    return JSON.parse(await readFile(latestFile, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return { version: 1, announcements: [] };
    throw error;
  }
};

const blobPut = async (path, body, contentType) => {
  const token = process.env.JAMIA_CMS_BLOB_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error('CMS storage is not configured');
  const response = await fetch(`https://blob.vercel-storage.com/${path}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'x-api-version': '7',
      'x-content-type': contentType
    },
    body,
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error('CMS storage write failed');
  return await response.json();
};
const writeContent = async (content) => {
  const body = JSON.stringify(content);
  if (process.env.JAMIA_CMS_BLOB_TOKEN || process.env.BLOB_READ_WRITE_TOKEN) {
    const path = process.env.JAMIA_CMS_BLOB_PATH || 'jamia-cms.json';
    await blobPut(path, body, 'application/json');
    return;
  }
  if (process.env.VERCEL_ENV === 'production') throw new Error('CMS storage is not configured');
  await writeFile(contentFile, `${body}\n`, 'utf8');
};

const validContent = (content) => {
  if (!content || typeof content !== 'object' || content.version !== 1 ||
      typeof content.theme !== 'object' || typeof content.pages !== 'object') return false;
  for (const page of Object.values(content.pages)) {
    if (!page || typeof page !== 'object' ||
        typeof page.texts !== 'object' || typeof page.images !== 'object' ||
        typeof page.links !== 'object' || typeof page.addedImages !== 'object') return false;
  }
  if (content.latestUpdates !== undefined &&
      (!content.latestUpdates || typeof content.latestUpdates !== 'object' ||
       !Array.isArray(content.latestUpdates.announcements))) return false;
  return true;
};

const upload = async (dataUrl) => {
  if (typeof dataUrl !== 'string' || dataUrl.length > 7_000_000) throw new Error('Image is too large');
  const match = /^data:(image\/(?:png|jpeg|webp|avif));base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error('Unsupported image type');
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > 5_000_000) throw new Error('Image is too large');
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif' }[match[1]];
  const name = `cms-${Date.now()}-${randomBytes(8).toString('hex')}.${extension}`;
  if (process.env.JAMIA_CMS_BLOB_TOKEN || process.env.BLOB_READ_WRITE_TOKEN) {
    const result = await blobPut(`cms/images/${name}`, buffer, match[1]);
    if (typeof result.url !== 'string') throw new Error('CMS upload failed');
    return result.url;
  }
  if (process.env.VERCEL_ENV === 'production') throw new Error('CMS storage is not configured');
  await mkdir(uploadDir, { recursive: true });
  await writeFile(`${uploadDir}${name}`, buffer);
  return `/uploads/${name}`;
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.searchParams.get('mode') === 'content') {
      try { return json(await readContent()); }
      catch (error) { return json({ ok: false, message: error.message }, 503); }
    }
    if (request.method === 'GET' && url.searchParams.get('mode') === 'latest') {
      try { return json(await readLatestUpdates()); }
      catch (error) { return json({ ok: false, message: error.message }, 503); }
    }
    if (request.method === 'GET' && url.searchParams.get('mode') === 'session') {
      return authenticated(request) ? json({ ok: true }) : json({ ok: false }, 401);
    }
    if (request.method !== 'POST') return error('Method not allowed', 405);
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return error('Origin rejected', 403);
    let body;
    try { body = await parseJson(request); }
    catch { return error('Invalid request', 400); }

    if (body.action === 'login') {
      if (!passwordMatches(body.password, process.env.JAMIA_ADMIN_PASSWORD)) return error('Invalid password', 401);
      const token = sign({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
      return json({ ok: true }, 200, {
        'Set-Cookie': sessionCookie(request, token, 28800)
      });
    }
    if (body.action === 'logout') {
      return json({ ok: true }, 200, {
        'Set-Cookie': sessionCookie(request, '', 0)
      });
    }
    if (!authenticated(request)) return error('Administrator sign-in required', 401);
    if (body.action === 'save') {
      if (!validContent(body.content)) return error('Invalid CMS content', 422);
      try {
        await writeContent(body.content);
        return json({ ok: true });
      } catch (error) {
        return error(error.message, 503);
      }
    }
    if (body.action === 'upload') {
      try { return json({ ok: true, url: await upload(body.dataUrl) }); }
      catch (error) { return error(error.message, 422); }
    }
    return error('Invalid action', 422);
  }
};
