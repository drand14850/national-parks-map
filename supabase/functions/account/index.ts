import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

// POST { action, ... } for people who have a username and no email:
//   signup  { username, password }        makes the account, returns its recovery code
//   recover { username, code, password }  sets a new password, returns the next recovery code
//   newcode {}  + the person's own token  replaces a lost recovery code
// Open to signed-out people, so signup and recover are limited per address and per hour.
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

// Supabase wants an email for every login. This placeholder can never receive mail; public/app.js builds the same one
const placeholder = (username: string) => `${username}@users.parks.invalid`;

// 80 random bits, shown as XXXX-XXXX-XXXX-XXXX without the easily confused I, L, O and U. Only the hash is stored
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const makeCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => LETTERS[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
async function hash(code: string) {
  const plain = code.toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0').replace(/[^0-9A-Z]/g, '');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(plain));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function allowed(request: Request, action: string, mine: number, all: number) {
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const who = (await hash('address ' + ip)).slice(0, 16);
  return must(await sb.rpc('allow_attempt', { k: `${action}:${who}`, most: mine })) && must(await sb.rpc('allow_attempt', { k: action, most: all }));
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  try {
    const body = await request.json().catch(() => ({}));
    const username = String(body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (body.action === 'newcode') {
      const jwt = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
      const { data, error } = await sb.auth.getUser(jwt);
      if (error || !data.user) return reply(401, { error: 'signed_out' });
      const code = makeCode();
      const rows = must(await sb.from('recovery').update({ code_hash: await hash(code) }).eq('user_id', data.user.id).select('username'));
      return rows.length ? reply(200, { code }) : reply(404, { error: 'no_username' });
    }

    if (body.action !== 'signup' && body.action !== 'recover') return reply(400, { error: 'action' });
    if (!/^[a-z0-9_-]{3,20}$/.test(username)) return reply(400, { error: 'bad_username' });
    if (password.length < 8 || new TextEncoder().encode(password).length > 72) return reply(400, { error: 'bad_password' });

    if (body.action === 'signup') {
      if (!(await allowed(request, 'signup', 10, 200))) return reply(429, { error: 'too_many' });
      const { data, error } = await sb.auth.admin.createUser({ email: placeholder(username), password, email_confirm: true });
      if (error?.code === 'email_exists' || error?.code === 'user_already_exists') return reply(409, { error: 'taken' });
      if (error?.code === 'weak_password') return reply(400, { error: 'weak_password', message: error.message });
      if (error) throw error;
      const code = makeCode();
      const saved = await sb.from('recovery').insert({ user_id: data.user.id, username, code_hash: await hash(code) });
      if (saved.error) {
        await sb.auth.admin.deleteUser(data.user.id);
        throw saved.error;
      }
      return reply(200, { code });
    }

    if (!(await allowed(request, 'recover', 10, 500))) return reply(429, { error: 'too_many' });
    // Swapping the hash in one step means a code can only ever be used once
    const old = await hash(String(body.code ?? ''));
    const code = makeCode();
    const rows = must(await sb.from('recovery').update({ code_hash: await hash(code) }).eq('username', username).eq('code_hash', old).select('user_id'));
    if (!rows.length) return reply(403, { error: 'no_match' });
    const { error } = await sb.auth.admin.updateUserById(rows[0].user_id, { password });
    if (error) {
      await sb.from('recovery').update({ code_hash: old }).eq('user_id', rows[0].user_id);
      if (error.code === 'weak_password') return reply(400, { error: 'weak_password', message: error.message });
      throw error;
    }
    return reply(200, { code });
  } catch (e) {
    console.error('account failed', e);
    return reply(500, { error: 'server' });
  }
});
