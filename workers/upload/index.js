// Prima slike sa formulara i čuva ih u privatnom R2 bucket-u pod nasumičnim imenom.
// Link ka slici dobija samo onaj kome stigne upit. Bucket briše slike posle 30 dana.
const MAX_BYTES = 10 * 1024 * 1024;
// R2 je besplatan do 10 GB; prijem staje pre toga da ne bi nastao trošak.
const MAX_TOTAL = 8 * 1000 * 1000 * 1000;
const PER_HOUR = 60;
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' };
const KEY = /^\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|heic)$/;

function sniff(h) {
  const s = String.fromCharCode(...h);
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'jpg';
  if (h[0] === 0x89 && s.slice(1, 4) === 'PNG') return 'png';
  if (s.slice(0, 4) === 'RIFF' && s.slice(8, 12) === 'WEBP') return 'webp';
  if (s.slice(4, 8) === 'ftyp' && /^(heic|heix|mif1|msf1)$/.test(s.slice(8, 12))) return 'heic';
  return null;
}

async function usedBytes(bucket) {
  let total = 0, cursor;
  do {
    const page = await bucket.list({ cursor });
    for (const o of page.objects) total += o.size;
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return total;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').includes(origin);
    const reply = (status, body) => new Response(JSON.stringify(body), {
      status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        ...(allowed ? { 'access-control-allow-origin': origin, vary: 'origin' } : {}),
      },
    });

    if (request.method === 'GET' && url.pathname.startsWith('/f/')) {
      const key = url.pathname.slice(3);
      const object = KEY.test(key) ? await env.UPLOADS.get(key) : null;
      if (!object) return new Response('Slika ne postoji ili je obrisana.', { status: 404 });
      return new Response(object.body, {
        headers: {
          'content-type': TYPES[key.split('.').pop()],
          'content-disposition': `attachment; filename="${key.slice(8)}"`,
          'x-content-type-options': 'nosniff',
          'x-robots-tag': 'noindex',
          'cache-control': 'private, no-store',
        },
      });
    }

    if (url.pathname !== '/upload' || request.method !== 'POST') return reply(404, { ok: false, error: 'not_found' });
    if (!allowed) return reply(403, { ok: false, error: 'forbidden' });
    const declared = Number(request.headers.get('content-length') || 0);
    if (!declared) return reply(411, { ok: false, error: 'length_required' });
    if (declared > MAX_BYTES + 64 * 1024) return reply(413, { ok: false, error: 'too_large' });

    const rateKey = `rl:${request.headers.get('cf-connecting-ip') || 'local'}:${Math.floor(Date.now() / 3600000)}`;
    const count = Number((await env.RATE.get(rateKey)) || 0);
    if (count >= PER_HOUR) return reply(429, { ok: false, error: 'rate_limited' });
    await env.RATE.put(rateKey, String(count + 1), { expirationTtl: 7200 });

    let file;
    try { file = (await request.formData()).get('file'); } catch { file = null; }
    if (!file || typeof file === 'string' || !file.size) return reply(400, { ok: false, error: 'no_file' });
    if (file.size > MAX_BYTES) return reply(413, { ok: false, error: 'too_large' });
    const ext = sniff(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!ext) return reply(415, { ok: false, error: 'type_not_allowed' });
    if ((await usedBytes(env.UPLOADS)) + file.size > MAX_TOTAL) return reply(507, { ok: false, error: 'full' });

    const key = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
    await env.UPLOADS.put(key, file.stream(), { httpMetadata: { contentType: TYPES[ext] } });
    return reply(201, { ok: true, url: `${url.origin}/f/${key}` });
  },
};
