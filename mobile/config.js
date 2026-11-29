
// ONE place for the API address. Change this when you get a domain/HTTPS.
// Never use localhost: on the emulator that means the emulator itself.
export const API_BASE = 'https://mern.rgod.me';

// POST JSON with a 10s timeout. Never throws on HTTP errors, only on network problems.
export async function postJson(path, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data = {};
    try {
      data = await res.json();
    } catch (e) {
      // response had no JSON body
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

// Figure images can be a full URL, "/uploads/x.png", or a bare "x.png".
export function resolveImage(img) {
  if (!img) return null;
  if (img.startsWith('http')) return img;
  if (img.startsWith('/')) return `${API_BASE}${img}`;
  return `${API_BASE}/uploads/${img}`;
}
