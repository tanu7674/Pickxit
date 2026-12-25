/* PikXit download counter: a Cloudflare Worker with a D1 database bound as DB.
   GET  returns {"downloads": 123}
   POST adds one. It stores a total for each day and nothing about the visitor. */
const SITES = ['https://pikxit.com', 'https://www.pikxit.com'];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = {
      'Access-Control-Allow-Origin': SITES.includes(origin) ? origin : SITES[0],
      'Vary': 'Origin',
      'Cache-Control': 'no-store'
    };
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS downloads (day TEXT PRIMARY KEY, total INTEGER NOT NULL)').run();

    if (request.method === 'POST') {
      if (!SITES.includes(origin)) return new Response('Not allowed', { status: 403, headers });
      await env.DB.prepare("INSERT INTO downloads VALUES (date('now'), 1) ON CONFLICT(day) DO UPDATE SET total = total + 1").run();
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'GET') return new Response('Not allowed', { status: 405, headers });
    const row = await env.DB.prepare('SELECT COALESCE(SUM(total), 0) AS downloads FROM downloads').first();
    return Response.json({ downloads: row.downloads }, { headers });
  }
};
