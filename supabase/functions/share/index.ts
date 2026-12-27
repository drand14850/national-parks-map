import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

// GET ?token=… : everything a view-only visitor may see of one map. Open to anyone who has the link,
// so the only thing it accepts is the map's own unguessable token.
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
  if (request.method !== 'GET') return reply(405, { error: 'method' });
  const token = new URL(request.url).searchParams.get('token') || '';
  if (!/^[A-Za-z0-9_-]{22}$/.test(token)) return reply(404, { error: 'not_found' });
  try {
    const map = must(await sb.from('maps').select('id,title,share_photos').eq('share_token', token).maybeSingle());
    if (!map) return reply(404, { error: 'not_found' });
    const [people, visited, trips, photos] = (
      await Promise.all([
        sb.from('people').select('id,name,color').eq('map_id', map.id).order('sort'),
        sb.from('visited').select('park').eq('map_id', map.id),
        sb.from('trips').select('id,park,y,m,trip_people(person_id)').eq('map_id', map.id),
        map.share_photos
          ? sb.from('photos').select('id,park').eq('map_id', map.id).order('added_at')
          : { data: [], error: null },
      ])
    ).map(must);

    // Photos and dates of an unticked park are hidden from its owner's map, so they stay out of the shared one too
    // deno-lint-ignore no-explicit-any
    type Row = any;
    const been = new Set(visited.map((v: Row) => v.park));
    const shown = photos.filter((p: Row) => been.has(p.park));
    const urls = new Map();
    if (shown.length) {
      const paths = shown.flatMap((p: Row) => [`${map.id}/${p.id}.jpg`, `${map.id}/${p.id}-t.jpg`]);
      for (const f of must(await sb.storage.from('photos').createSignedUrls(paths, 3600))) urls.set(f.path, f.signedUrl);
    }
    return reply(200, {
      title: map.title,
      people,
      visited: [...been],
      trips: trips
        .filter((t: Row) => been.has(t.park))
        .map(({ trip_people, ...t }: Row) => ({ ...t, who: trip_people.map((w: Row) => w.person_id) })),
      photos: shown.map((p: Row) => ({
        id: p.id,
        park: p.park,
        full: urls.get(`${map.id}/${p.id}.jpg`),
        thumb: urls.get(`${map.id}/${p.id}-t.jpg`),
      })),
    });
  } catch (e) {
    console.error('share failed', e);
    return reply(500, { error: 'server' });
  }
});
