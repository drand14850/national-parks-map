import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

// POST with the person's own access token: removes their photos, map and login.
// The token is checked below with getUser, and only that person's own data is touched.
const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
const sb = createClient(Deno.env.get('SUPABASE_URL')!, keys.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Cache-Control': 'no-store' };
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: cors });
// deno-lint-ignore no-explicit-any
const must = ({ data, error }: any) => {
  if (error) throw error;
  return data;
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  const jwt = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!jwt) return reply(401, { error: 'signed_out' });
  try {
    const { data, error } = await sb.auth.getUser(jwt);
    if (error || !data.user) return reply(401, { error: 'signed_out' });
    const map = must(await sb.from('maps').select('id').eq('owner', data.user.id).maybeSingle());
    if (map) {
      const box = sb.storage.from('photos');
      for (let i = 0; i < 20; i++) {
        const files = must(await box.list(map.id, { limit: 100 }));
        if (!files.length) break;
        must(await box.remove(files.map((f: { name: string }) => `${map.id}/${f.name}`)));
      }
    }
    must(await sb.auth.admin.deleteUser(data.user.id)); // the map and everything in it go with the user
    return reply(200, { ok: true });
  } catch (e) {
    console.error('delete failed', e);
    return reply(500, { error: 'server' });
  }
});
