// Aile İşleri — üye oluşturma (yalnız ev yöneticisi)
// Supabase Edge Function. Servis anahtarı yalnız burada kullanılır; uygulamaya gitmez.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const USERNAME_RE = /^[a-z0-9._-]{3,20}$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Yalnız POST' }, 405)

  try {
    const auth = req.headers.get('Authorization') ?? ''
    const url = Deno.env.get('SUPABASE_URL')!
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const caller = createClient(url, anon, { global: { headers: { Authorization: auth } } })
    const {
      data: { user },
    } = await caller.auth.getUser()
    if (!user) return json({ error: 'Oturum gerekli' }, 401)

    const { data: me } = await caller.from('profiles').select('role, household_id').eq('id', user.id).single()
    if (!me || me.role !== 'admin' || !me.household_id) {
      return json({ error: 'Yalnız ev yöneticisi üye ekleyebilir' }, 403)
    }

    const body = await req.json().catch(() => ({}))
    const username = String(body.username ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const name = String(body.name ?? '').trim()

    if (!USERNAME_RE.test(username)) {
      return json({ error: 'Kullanıcı adı 3-20 karakter; küçük harf, rakam, . _ - kullan.' }, 400)
    }
    if (password.length < 6) return json({ error: 'Şifre en az 6 karakter olmalı.' }, 400)
    if (!name) return json({ error: 'Ad gerekli.' }, 400)

    const email = `${username}@aile.local`
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } })

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    })
    if (error || !created?.user) {
      const msg = error?.message ?? 'Kullanıcı oluşturulamadı'
      const tr = /already|registered|exists/i.test(msg) ? 'Bu kullanıcı adı zaten alınmış.' : msg
      return json({ error: tr }, 400)
    }

    const { error: pErr } = await admin
      .from('profiles')
      .update({ household_id: me.household_id, name, role: 'member' })
      .eq('id', created.user.id)
    if (pErr) return json({ error: `Profil bağlanamadı: ${pErr.message}` }, 500)

    return json({ ok: true, username, email })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
