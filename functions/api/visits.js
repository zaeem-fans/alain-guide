// دليل العين: عداد الزيارات (Cloudflare Pages Functions)
// يحتاج ربط مساحة KV باسم VISITS من إعدادات المشروع في Cloudflare.
// يحسب الزيارات بنفس طريقة Cloudflare Web Analytics: كل مرة أحد يدخل الدليل من برا
// تنحسب زيارة، حتى لو نفس الشخص رجع بعدين. التنقل داخل الدليل ما ينحسب (الصفحة تتحقق من هذا).
// BASE: الزيارات اللي سجلها Cloudflare قبل ما يشتغل العداد (170 لين 26 ديسمبر 2026، ناقص 25 حسبها العداد).
const BASE = 145;

const J = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

async function hash(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
}

const BOT = /bot|crawl|spider|slurp|preview|fetch|headless|lighthouse|python|curl|wget/i;

export async function onRequest({ request, env }) {
  const kv = env.VISITS;
  if (!kv) return J({ error: 'no-kv' }, 503);
  let total = +(await kv.get('total') || 0);
  if (request.method === 'POST' && !BOT.test(request.headers.get('user-agent') || '')) {
    // حماية من التلاعب: نفس الشبكة تزيد العداد 3 مرات بالكثير في الدقيقة
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    const key = 'rl:' + await hash(ip) + ':' + Math.floor(Date.now() / 60000);
    const n = +(await kv.get(key) || 0);
    if (n < 3) {
      await kv.put(key, String(n + 1), { expirationTtl: 120 });
      total += 1;
      await kv.put('total', String(total));
    }
  }
  return J({ total: total + BASE });
}
