// دليل العين: عداد الزوار (Cloudflare Pages Functions)
// يحتاج ربط مساحة KV باسم VISITS من إعدادات المشروع في Cloudflare.
// كل جهاز/شبكة ينحسب مرة وحدة في اليوم، عشان التحديث المتكرر ما يزيد العدد.
// BASE: الزيارات اللي سجلها Cloudflare Web Analytics قبل ما يشتغل العداد (170 زيارة لين 26 ديسمبر 2026، ناقص 25 حسبها العداد نفسه).
const BASE = 145;

const J = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

async function hash(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
}

export async function onRequest({ request, env }) {
  const kv = env.VISITS;
  if (!kv) return J({ error: 'no-kv' }, 503);
  let total = +(await kv.get('total') || 0);
  if (request.method === 'POST') {
    // يوم دبي (UTC+4)، وعنوان الشبكة ينحفظ مشفّر ويختفي بعد يومين
    const day = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    const key = 'seen:' + day + ':' + await hash(ip + '|' + day);
    if (!(await kv.get(key))) {
      await kv.put(key, '1', { expirationTtl: 172800 });
      total += 1;
      await kv.put('total', String(total));
    }
  }
  return J({ total: total + BASE });
}
