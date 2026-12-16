// Local Supabase-compatible backend for the Barsoo dev preview.
//
// The sandbox this preview runs in cannot reach *.supabase.co, so every server-side
// Supabase call (server functions: create/edit/activate/delete people) would fail
// while browser-side calls kept working. This script boots a self-contained stack
// the whole app can talk to:
//
//   1. embedded PostgreSQL (npm `embedded-postgres`) on 127.0.0.1:54322
//   2. Supabase Lite (`@supabase/lite` — PostgREST + GoTrue compatible, real
//      Postgres backend so plpgsql RPCs and native RLS work) on 127.0.0.1:54321
//   3. a thin Auth-Admin API shim for /auth/v1/admin/users* (createUser /
//      updateUserById / deleteUser) which Supabase Lite does not implement yet —
//      the app's person management server functions depend on it.
//
// The Vite dev server proxies /rest, /auth and /storage here for browser calls,
// and SUPABASE_URL points server-side code straight at 127.0.0.1:54321.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";
import { createPostgresConnection } from "@supabase/lite/postgres";
import { App } from "@supabase/lite";
import { serve } from "@hono/node-server";
import bcrypt from "bcryptjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PG_PORT = 54322;
const API_PORT = 54321;
const PG_USER = "postgres";
const PG_PASSWORD = "barsoo-local-pg";
const PG_DB = "barsoo";
const PG_URL = `postgres://${PG_USER}:${PG_PASSWORD}@127.0.0.1:${PG_PORT}/${PG_DB}`;

export const PUBLISHABLE_KEY = "sb_publishable_barsoo_local";
export const SERVICE_KEY = "sb_secret_barsoo_local";
const JWT_SECRET = "barsoo-local-dev-jwt-secret";

// ---------------------------------------------------------------------------
// 1. PostgreSQL
// ---------------------------------------------------------------------------
async function startPostgres() {
  const dataDir = path.join(ROOT, ".backend", "pgdata");
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: PG_USER,
    password: PG_PASSWORD,
    port: PG_PORT,
    persistent: true,
    onLog: (line) => console.log("[pg]", line),
    onError: (line) => console.error("[pg:err]", line),
  });
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) await pg.initialise();
  try {
    await pg.start();
  } catch (err) {
    // A previous instance may still be running (crashed runs leave the cluster
    // up). Reuse it when the port answers; otherwise surface the error.
    const probe = await import("node:net").then((m) => m.default);
    const up = await new Promise((resolve) => {
      const s = probe.connect({ host: "127.0.0.1", port: PG_PORT }, () => { s.end(); resolve(true); });
      s.on("error", () => resolve(false));
      s.setTimeout(1500, () => { s.destroy(); resolve(false); });
    });
    if (!up) throw err;
    console.log("[local-supabase] postgres already running — reusing it");
  }
  try {
    await pg.createDatabase(PG_DB);
  } catch {
    /* already exists on restart */
  }
  return pg;
}

// ---------------------------------------------------------------------------
// 2. Schema + seed (applied with the `pg` client embedded-postgres provides)
// ---------------------------------------------------------------------------
async function applySchemaAndSeed(pg) {
  const client = pg.getPgClient(PG_DB);
  await client.connect();
  try {
    // Vanilla Postgres lacks Supabase's reserved roles referenced by the grants.
    await client.query(`DO $$ BEGIN
      CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    const { rows } = await client.query("SELECT to_regclass('public.profiles') AS t");
    await client.query("CREATE TABLE IF NOT EXISTS _barsoo_schema_parts (part text PRIMARY KEY, applied_at timestamptz DEFAULT now())");
    const done = new Set((await client.query("SELECT part FROM _barsoo_schema_parts")).rows.map((r) => r.part));
    if (!rows[0].t || done.size < 3) {
      console.log("[local-supabase] applying app schema…");
      for (const part of ["schema-part1.sql", "schema-part2.sql", "schema-part3.sql"]) {
        if (done.has(part)) continue;
        await client.query(readFileSync(path.join(ROOT, "scripts", part), "utf8"));
        await client.query("INSERT INTO _barsoo_schema_parts (part) VALUES ($1) ON CONFLICT (part) DO NOTHING", [part]);
      }
    }
  } finally {
    await client.end();
  }
  return client;
}

async function seedAccounts(sql) {
  // Test accounts so the preview is immediately usable (username → email @barsoo.local):
  //   admin / admin123456 · driver1 / driver123456 · emp1 / emp123456
  const accounts = [
    { id: "11111111-1111-4111-8111-111111111111", username: "admin", full: "مدیر برسو", pass: "admin123456", role: "admin" },
    { id: "22222222-2222-4222-8222-222222222222", username: "driver1", full: "رضا راننده", pass: "driver123456", role: "driver" },
    { id: "33333333-3333-4333-8333-333333333333", username: "emp1", full: "سمیرا کارمند", pass: "emp123456", role: "employee" },
  ];
  for (const a of accounts) {
    const email = `${a.username}@barsoo.local`;
    const hash = bcrypt.hashSync(a.pass, 10);
    await sql`
      INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
      VALUES (${a.id}, 'authenticated', 'authenticated', ${email}, ${hash}, now(),
              '{"provider":"email","providers":["email"]}'::jsonb,
              ${JSON.stringify({ username: a.username, full_name: a.full })}::jsonb, now(), now())
      ON CONFLICT (id) DO NOTHING`;
    await sql`
      INSERT INTO auth.identities (id, provider, provider_id, user_id, identity_data, last_sign_in_at, created_at, updated_at)
      SELECT gen_random_uuid(), 'email', ${a.id}::text, ${a.id}::uuid,
             jsonb_build_object('sub', ${a.id}::text, 'email', ${email}::text, 'email_verified', true), now(), now(), now()
      WHERE NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id = ${a.id}::uuid)`;
  }
  await sql`
    INSERT INTO public.profiles (id, username, full_name, is_active, personnel_id, phone) VALUES
      ('11111111-1111-4111-8111-111111111111','admin','مدیر برسو', true, NULL, NULL),
      ('22222222-2222-4222-8222-222222222222','driver1','رضا راننده', true, '1001', '09121110001'),
      ('33333333-3333-4333-8333-333333333333','emp1','سمیرا کارمند', true, '2001', '09122220002')
    ON CONFLICT (id) DO NOTHING`;
  await sql`
    INSERT INTO public.user_roles (user_id, role) VALUES
      ('11111111-1111-4111-8111-111111111111','admin'),
      ('22222222-2222-4222-8222-222222222222','driver'),
      ('33333333-3333-4333-8333-333333333333','employee')
    ON CONFLICT DO NOTHING`;
  await sql`
    INSERT INTO public.vehicles (id, plate_number, model, capacity, color, is_active)
    VALUES ('44444444-4444-4444-8444-444444444444','12 ب 345 ایران 67','پژو پارس',4,'سفید',true)
    ON CONFLICT (id) DO NOTHING`;
  await sql`
    INSERT INTO public.drivers (id, vehicle_id, monthly_salary, emergency_phone, start_address)
    VALUES ('22222222-2222-4222-8222-222222222222','44444444-4444-4444-8444-444444444444', 90000000, '09123330003','تهران، سعادت‌آباد')
    ON CONFLICT (id) DO NOTHING`;
  await sql`
    INSERT INTO public.employees (id, department, home_address, transport_preference, gender)
    VALUES ('33333333-3333-4333-8333-333333333333','فناوری اطلاعات','تهران، ونک','both','female')
    ON CONFLICT (id) DO NOTHING`;
  await sql`
    INSERT INTO public.company_settings (id, workplace_name, workplace_address, workplace_lat, workplace_lng)
    VALUES (1,'دفتر مرکزی برسو','تهران، جردن',35.7575,51.4100) ON CONFLICT (id) DO NOTHING`;
  console.log("[local-supabase] seeded admin / driver1 / emp1");
}

// ---------------------------------------------------------------------------
// 3. Auth-Admin API shim (GoTrue /auth/v1/admin/users* subset the app needs)
// ---------------------------------------------------------------------------
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function userJson(row) {
  return {
    id: row.id,
    aud: row.aud ?? "authenticated",
    role: row.role ?? "authenticated",
    email: row.email ?? null,
    phone: row.phone ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    email_confirmed_at: row.email_confirmed_at ?? null,
    invited_at: null,
    confirmation_sent_at: row.confirmation_sent_at ?? null,
    confirmation_token: "",
    recovery_sent_at: row.recovery_sent_at ?? null,
    recovery_token: "",
    email_change_sent_at: null,
    email_change: null,
    new_email: null,
    email_change_confirm_status: row.email_change_confirm_status ?? 0,
    last_sign_in_at: row.last_sign_in_at ?? null,
    raw_app_meta_data: row.raw_app_meta_data ?? {},
    raw_user_meta_data: row.raw_user_meta_data ?? {},
    is_super_admin: null,
    identities: [],
    banned_until: row.banned_until ?? null,
    deleted_at: row.deleted_at ?? null,
  };
}

/** Parses GoTrue ban_duration strings ("876000h", "7d", "none"). */
function banUntil(duration) {
  if (!duration || duration === "none") return null;
  const units = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
  let seconds = 0;
  for (const [, n, u] of duration.matchAll(/(\d+)([smhdw])/g)) seconds += Number(n) * units[u];
  return new Date(Date.now() + seconds * 1000);
}

function isServiceKey(request) {
  const key = request.headers.get("apikey") ?? "";
  const auth = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return key === SERVICE_KEY || auth === SERVICE_KEY;
}

async function adminShim(request, url, sql) {
  if (!isServiceKey(request)) return json({ code: 401, error_code: "unauthorized", msg: "Invalid API key" }, 401);
  const method = request.method;
  const match = url.pathname.match(/^\/auth\/v1\/admin\/users\/([^/]+)$/);
  try {
    if (method === "POST" && url.pathname === "/auth/v1/admin/users") {
      const body = await request.json();
      const email = String(body.email ?? "").toLowerCase();
      const id = crypto.randomUUID();
      const hash = bcrypt.hashSync(String(body.password ?? ""), 10);
      const confirmed = body.email_confirm ? new Date().toISOString() : null;
      const appMeta = body.app_metadata ?? { provider: "email", providers: ["email"] };
      const userMeta = body.user_metadata ?? {};
      const [row] = await sql.begin(async (tx) => {
        const [u] = await tx`
          INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at,
                                  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
          VALUES (${id}, 'authenticated', 'authenticated', ${email}, ${hash}, ${confirmed},
                  ${JSON.stringify(appMeta)}::jsonb, ${JSON.stringify(userMeta)}::jsonb, now(), now())
          RETURNING *`;
        await tx`
          INSERT INTO auth.identities (id, provider, provider_id, user_id, identity_data, last_sign_in_at, created_at, updated_at)
          VALUES (gen_random_uuid(), 'email', ${id}::text, ${id}::uuid,
                  jsonb_build_object('sub', ${id}::text, 'email', ${email}::text, 'email_verified', ${confirmed != null}::boolean), now(), now(), now())`;
        return [u];
      });
      return json(userJson(row));
    }
    if (method === "GET" && url.pathname === "/auth/v1/admin/users") {
      const rows = await sql`SELECT * FROM auth.users ORDER BY created_at`;
      return json({ users: rows.map(userJson), aud: "" });
    }
    if (match && method === "GET") {
      const [row] = await sql`SELECT * FROM auth.users WHERE id = ${match[1]}`;
      if (!row) return json({ code: 404, error_code: "user_not_found", msg: "User not found" }, 404);
      return json(userJson(row));
    }
    if (match && method === "PUT") {
      const body = await request.json();
      const [existing] = await sql`SELECT * FROM auth.users WHERE id = ${match[1]}`;
      if (!existing) return json({ code: 404, error_code: "user_not_found", msg: "User not found" }, 404);
      let email = existing.email;
      if (body.email !== undefined) email = String(body.email).toLowerCase();
      let hash = existing.encrypted_password;
      if (body.password !== undefined) hash = bcrypt.hashSync(String(body.password), 10);
      let confirmedAt = existing.email_confirmed_at;
      if (body.email_confirm && body.email !== undefined) confirmedAt = new Date().toISOString();
      let banned = existing.banned_until;
      if (body.ban_duration !== undefined) banned = banUntil(body.ban_duration);
      const [row] = await sql`
        UPDATE auth.users SET email = ${email}, encrypted_password = ${hash},
          email_confirmed_at = ${confirmedAt}, banned_until = ${banned}, updated_at = now()
        WHERE id = ${match[1]} RETURNING *`;
      return json(userJson(row));
    }
    if (match && method === "DELETE") {
      await sql`DELETE FROM auth.users WHERE id = ${match[1]}`;
      return json({});
    }
  } catch (err) {
    if (err && (err.code === "23505" || /duplicate/i.test(String(err.message)))) {
      return json({ code: 422, error_code: "email_exists", msg: "A user with this email address has already been registered" }, 422);
    }
    return json({ code: 400, msg: String(err && err.message ? err.message : err) }, 400);
  }
  return json({ code: 404, error_code: "not_found", msg: "Not found" }, 404);
}

// ---------------------------------------------------------------------------
// 4. Wire it together
// ---------------------------------------------------------------------------
let pgInstance = null;

async function main() {
  const pg = await startPostgres();
  pgInstance = pg;
  console.log("[local-supabase] postgres up");

  const connection = await createPostgresConnection({ url: PG_URL });
  const app = new App({
    connection,
    auth: {
      enabled: true,
      jwt_secret: JWT_SECRET,
      jwt_expiry: 3600,
      enable_signup: false,
      publishable_key: PUBLISHABLE_KEY,
      secret_key: SERVICE_KEY,
    },
    api: { schemas: ["public"] },
  });
  // init() wires the app; ensureSystemSchema() provisions the auth schema —
  // both must run before the app schema, whose grants and functions reference
  // auth.users.
  await app.init();
  await app.ensureSystemSchema();
  console.log("[local-supabase] supalite ready");

  await applySchemaAndSeed(pg);
  console.log("[local-supabase] schema ready");

  // Supabase Lite provisions its auth schema on init — seed afterwards.
  const { default: postgres } = await import("postgres");
  const sql = postgres(PG_URL, { max: 4 });
  await seedAccounts(sql);

  serve({
    port: API_PORT,
    hostname: "127.0.0.1",
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/auth/v1/admin/")) return adminShim(request, url, sql);
      const res = await app.fetch(request, { peerAddress: env?.incoming?.socket?.remoteAddress ?? null });
      // Sign-in diagnostics (never log secrets — only shape + outcome).
      if (url.pathname === "/auth/v1/token" && request.method === "POST") {
        let email = null, pwLen = null, pwAscii = null;
        try {
          const body = await request.clone().json();
          email = body.email ?? null;
          const pw = String(body.password ?? "");
          pwLen = pw.length;
          pwAscii = /^[\x20-\x7e]+$/.test(pw);
        } catch { /* non-json body */ }
        console.log(`[auth] token email=${email} pw_len=${pwLen} pw_ascii_only=${pwAscii} host=${request.headers.get("host")} origin=${request.headers.get("origin") ?? "-"} -> ${res.status}`);
      }
      return res;
    },
  });
  console.log(`[local-supabase] ready on http://127.0.0.1:${API_PORT} (pg on ${PG_PORT})`);
}

main().catch(async (err) => {
  console.error("[local-supabase] failed:", err, err?.stack ?? "");
  try { await pgInstance?.stop(); } catch { /* keep the original error */ }
  process.exit(1);
});
