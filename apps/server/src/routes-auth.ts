import { createHash, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { dayIn, mainRole, MAX_PARTY_THEMES, SECURITY_PROFILES, storedPhone, themeProblems } from '@urna-abierta/domain';
import { type Actor, attemptLimiter, audit, authenticated, can, DEVICE_IDLE_DAYS, forgetActors, getSetting, hashToken, inTransaction, loadActor, needsSecondFactor, newToken, newTotpSecret, seal, securityProfile, setSetting, totpStep, unseal } from './actor.ts';
import { clock } from './clock.ts';
import { rollRevision, tableRoll } from './routes-sync.ts';
import { pushKey } from './push.ts';

/** The theme chosen when installing is the one everyone sees until the party says otherwise. */
const defaultParty = () => ({ name: '', theme: process.env.URNA_TEMA ?? 'aula' });
export const INVITATION_DAYS = 14;
const GUESSES_ALLOWED = 10;
const GUESS_WINDOW_MS = 15 * 60_000;
/** Wrong 8-digit codes from anywhere in that window: guessing one of a hundred million takes far more than this. */
const CODE_GUESSES_ALLOWED = 200;
/** Codes to bring a session to an installed app: one is enough, a few if the first expired or was mistyped. */
const HANDOFFS_ALLOWED = 10;

/**
 * `by` is who asks for it, or null for the demo of whoever runs the server. A device that comes from the link of
 * someone who does not manage people works only as the poll watcher the link was for (see loadActor), and does not set
 * up the second step of a person who never did.
 */
export async function createInvitation(pool: pg.Pool, userId: string, by: Actor | null): Promise<string> {
  const token = newToken();
  await pool.query(`INSERT INTO invitations (token_hash, user_id, expires_at, may_enroll) VALUES ($1, $2, now() + make_interval(days => $3), $4)`, [hashToken(token), userId, INVITATION_DAYS, by === null || can(by, 'users.manage')]);
  return token;
}

async function newDevice(pool: pg.Pool, userId: string, mayEnroll: boolean): Promise<string> {
  const token = newToken();
  await pool.query('INSERT INTO devices (id, user_id, token_hash, may_enroll) VALUES ($1, $2, $3, $4)', [randomUUID(), userId, hashToken(token), mayEnroll]);
  return token;
}

/**
 * The same credential, kept by the browser where no script of the page can read it, and sent only to these routes.
 * Safari erases what a page stored after a week without opening it, but not this: with it the phone gets back in by
 * itself, and brings its table from the server again. Anywhere else, it does nothing.
 */
const DEVICE_COOKIE = 'urna_aparato';
function keepDevice(request: FastifyRequest, reply: FastifyReply, token: string | null): void {
  const secure = request.protocol === 'https' ? '; Secure' : '';
  void reply.header('set-cookie', `${DEVICE_COOKIE}=${token ?? ''}; Path=/api/auth; HttpOnly; SameSite=Strict${secure}; Max-Age=${token ? DEVICE_IDLE_DAYS * 86_400 : 0}`);
}
const keptDevice = (request: FastifyRequest): string | null =>
  new RegExp(`(?:^|; )${DEVICE_COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(request.headers.cookie ?? '')?.[1] ?? null;

/**
 * The installer leaves on the server only the hash of the setup code, in URNA_SETUP_CODE_HASH: the cloud keeps what
 * installs a server where its console shows it. A server started by hand may have the code itself, in URNA_SETUP_CODE.
 */
function isSetupCode(code: unknown): boolean {
  const { URNA_SETUP_CODE: plain, URNA_SETUP_CODE_HASH: hashed } = process.env;
  const expected = hashed ? hashed.toLowerCase() : plain ? hashToken(plain) : '';
  if (typeof code !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) return false;
  return timingSafeEqual(Buffer.from(hashToken(code)), Buffer.from(expected));
}

interface StoredTheme {
  id: string;
  archivosFuentes?: { sha256?: string; datos?: string }[];
}

/** Whether a theme with this id fits: it replaces one with the same id, or there is still room for one more. */
export async function themeFits(pool: pg.Pool, id: string): Promise<boolean> {
  const themes = await getSetting<StoredTheme[]>(pool, 'themes', []);
  return themes.some((other) => other.id === id) || themes.length < MAX_PARTY_THEMES;
}

/**
 * A theme that passed the reading check. With the same id, it replaces the previous one. It comes as
 * one file, and its fonts are kept apart: each phone asks for them once, and not every time it opens.
 */
export async function addTheme(pool: pg.Pool, theme: StoredTheme): Promise<void> {
  const fonts = [];
  for (const { datos, ...font } of theme.archivosFuentes ?? []) {
    const [, mediaType, base64] = /^data:([^;]+);base64,(.*)$/.exec(datos ?? '') ?? [];
    const bytes = Buffer.from(base64 ?? '', 'base64');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    await pool.query('INSERT INTO theme_fonts (sha256, media_type, data) VALUES ($1, $2, $3) ON CONFLICT (sha256) DO NOTHING', [sha256, mediaType, bytes]);
    fonts.push({ ...font, sha256 });
  }
  const themes = await getSetting<StoredTheme[]>(pool, 'themes', []);
  const stored = [...themes.filter((other) => other.id !== theme.id), { ...theme, ...(fonts.length > 0 ? { archivosFuentes: fonts } : {}) }];
  await setSetting(pool, 'themes', stored);
  // What the replaced theme had and no other uses goes away.
  const inUse = stored.flatMap((item) => (item.archivosFuentes ?? []).map((font) => font.sha256));
  await pool.query('DELETE FROM theme_fonts WHERE NOT (sha256 = ANY($1))', [inUse]);
}

export const MAX_THEME_BYTES = 24 * 1024 * 1024;

export function authRoutes(app: FastifyInstance, pool: pg.Pool) {
  const guesses = attemptLimiter(GUESSES_ALLOWED, GUESS_WINDOW_MS);
  // A code of 8 digits is guessable from many addresses: past this many wrong ones in a window, from anywhere, codes
  // wait. Invitation links, which cannot be guessed, keep working.
  const codeGuesses = attemptLimiter(CODE_GUESSES_ALLOWED, GUESS_WINDOW_MS);
  const beforeSecondFactor = authenticated(pool, { beforeSecondFactor: true });
  const handoffs = attemptLimiter(HANDOFFS_ALLOWED, GUESS_WINDOW_MS);
  // Apart from invitations: the setup code is tried only before anyone got in, by whoever installed the server.
  const setupGuesses = attemptLimiter(GUESSES_ALLOWED, GUESS_WINDOW_MS);
  /** The setup code, with its own limit per address. Null if it may go on, or else what was already answered. */
  const refuseSetup = (request: FastifyRequest, reply: FastifyReply, code: unknown) => {
    if (setupGuesses.blocked(request.ip)) return reply.code(429).send({ error: 'too_many_attempts' });
    if (isSetupCode(code)) return null;
    setupGuesses.failed(request.ip);
    return reply.code(403).send({ error: 'wrong_code' });
  };

  /** What anyone can know before logging in: nothing more than how the app should look. */
  app.get('/api/public', async () => {
    const admins = await pool.query(`SELECT 1 FROM role_assignments WHERE role = 'sistema' LIMIT 1`);
    return {
      setupNeeded: admins.rowCount === 0,
      party: await getSetting(pool, 'party', defaultParty()),
      themes: await getSetting(pool, 'themes', []),
    };
  });

  /** The first administrator: only with the code the installer showed. */
  app.post<{ Body: { code?: unknown; name?: unknown; phone?: unknown; accepted?: unknown } }>('/api/setup', async (request, reply) => {
    const { code, name, phone, accepted } = request.body ?? {};
    const admins = await pool.query(`SELECT 1 FROM role_assignments WHERE role = 'sistema' LIMIT 1`);
    if (admins.rowCount !== 0) return reply.code(409).send({ error: 'already_set_up' });
    if (refuseSetup(request, reply, code)) return reply;
    if (typeof name !== 'string' || !name.trim() || name.length > 120) return reply.code(400).send({ error: 'invalid_name' });
    if (accepted !== true) return reply.code(400).send({ error: 'must_accept_responsibility' });
    // Two people with the code at the same moment: one of them is the first administrator, and the other hears it.
    const userId = await inTransaction(pool, async (client) => {
      await client.query(`SELECT pg_advisory_xact_lock(hashtext('urna-setup'))`);
      const already = await client.query(`SELECT 1 FROM role_assignments WHERE role = 'sistema' LIMIT 1`);
      if (already.rowCount !== 0) return null;
      const id = randomUUID();
      await client.query('INSERT INTO users (id, name, phone) VALUES ($1, $2, $3)', [id, name.trim(), storedPhone(phone)]);
      for (const role of ['sistema', 'coordinacion']) {
        await client.query('INSERT INTO role_assignments (id, user_id, role) VALUES ($1, $2, $3)', [randomUUID(), id, role]);
      }
      return id;
    });
    if (!userId) return reply.code(409).send({ error: 'already_set_up' });
    await setSetting(pool, 'responsibility_accepted', { at: new Date().toISOString(), by: userId });
    await audit(pool, { userId } as never, 'setup', userId);
    const device = await newDevice(pool, userId, true);
    keepDevice(request, reply, device);
    return { token: device };
  });

  /** The theme chosen in the installer, which arrives right after the server starts and before anyone gets in. */
  // Once someone got in, a theme this big is not even read.
  const stillOpen = async (_request: FastifyRequest, reply: FastifyReply) => {
    const admins = await pool.query(`SELECT 1 FROM role_assignments WHERE role = 'sistema' LIMIT 1`);
    if (admins.rowCount !== 0) return reply.code(409).send({ error: 'already_set_up' });
  };
  app.put<{ Body: { code?: unknown; theme?: unknown } }>('/api/setup/theme', { onRequest: stillOpen, bodyLimit: MAX_THEME_BYTES }, async (request, reply) => {
    const { code, theme } = request.body ?? {};
    const admins = await pool.query(`SELECT 1 FROM role_assignments WHERE role = 'sistema' LIMIT 1`);
    if (admins.rowCount !== 0) return reply.code(409).send({ error: 'already_set_up' });
    if (refuseSetup(request, reply, code)) return reply;
    const problems = themeProblems(theme);
    if (problems.length > 0) return reply.code(422).send({ error: 'theme_not_usable', problems });
    if (!(await themeFits(pool, (theme as StoredTheme).id))) return reply.code(409).send({ error: 'too_many_themes', max: MAX_PARTY_THEMES });
    await addTheme(pool, theme as StoredTheme);
    await audit(pool, null, 'theme.added', (theme as StoredTheme).id);
    return { ok: true };
  });

  /** Not private, because it shows before anyone logs in. Its address is its hash, so it never changes. */
  app.get<{ Params: { sha: string } }>('/api/theme-fonts/:sha', async (request, reply) => {
    const { sha } = request.params;
    if (!/^[0-9a-f]{64}$/.test(sha)) return reply.code(400).send({ error: 'invalid_font' });
    const found = await pool.query('SELECT media_type, data FROM theme_fonts WHERE sha256 = $1', [sha]);
    if (!found.rows[0]) return reply.code(404).send({ error: 'not_found' });
    return reply.type(found.rows[0].media_type).header('cache-control', 'public, max-age=31536000, immutable').send(found.rows[0].data);
  });

  /** An invitation works once, and turns into this device's own credential. */
  app.post<{ Body: { token?: unknown } }>('/api/auth/redeem', async (request, reply) => {
    const { token } = request.body ?? {};
    if (typeof token !== 'string') return reply.code(400).send({ error: 'invalid_request' });
    // Only the short code can be guessed. A link is too long for that, and a whole school may share one address:
    // opening used links again must not keep out someone with a good one.
    const short = /^\d{8}$/.test(token);
    if (short && (guesses.blocked(request.ip) || codeGuesses.blocked('codes'))) return reply.code(429).send({ error: 'too_many_attempts' });
    if (short) {
      guesses.failed(request.ip);
      codeGuesses.failed('codes');
    }
    let wrong = false;
    let used: pg.QueryResult;
    try {
      used = await pool.query(
        `UPDATE invitations SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id, may_enroll`,
        [hashToken(token)],
      );
      wrong = used.rowCount === 0;
    } finally {
      if (short && !wrong) {
        guesses.forgive(request.ip);
        codeGuesses.forgive('codes');
      }
    }
    const userId = used.rows[0]?.user_id;
    if (!userId) return reply.code(410).send({ error: 'invitation_not_valid' });
    await audit(pool, { userId } as never, 'device.joined', userId);
    const device = await newDevice(pool, userId, used.rows[0].may_enroll);
    keepDevice(request, reply, device);
    return { token: device };
  });

  /** A phone whose browser erased what the app had stored: the same device gets in again, if it still may. */
  app.post('/api/auth/resume', async (request, reply) => {
    const kept = keptDevice(request);
    const actor = kept ? await loadActor(pool, kept) : null;
    if (!kept || !actor) {
      if (kept) keepDevice(request, reply, null);
      return reply.code(401).send({ error: 'not_authenticated' });
    }
    keepDevice(request, reply, kept);
    await audit(pool, actor, 'device.resumed', actor.userId);
    return { token: kept };
  });

  /** A short code to bring this person's session to an installed app, which on iPhone starts empty. */
  app.post('/api/auth/handoff', { preHandler: beforeSecondFactor }, async (request, reply) => {
    if (handoffs.blocked(request.actor.userId)) return reply.code(429).send({ error: 'too_many_attempts' });
    handoffs.failed(request.actor.userId);
    const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
    await pool.query(`INSERT INTO invitations (token_hash, user_id, expires_at, may_enroll) VALUES ($1, $2, now() + interval '15 minutes', $3)`, [hashToken(code), request.actor.userId, request.actor.mayEnroll]);
    return { code };
  });

  /**
   * The secret is kept sealed. It is shown once, and again only while it was never confirmed, to a device that may set
   * it up: one that came from the link of someone who does not manage people asks for a new link.
   */
  app.post('/api/auth/second-factor/start', { preHandler: beforeSecondFactor }, async (request, reply) => {
    const { actor } = request;
    const found = await pool.query('SELECT totp_sealed FROM users WHERE id = $1', [actor.userId]);
    if (found.rows[0].totp_sealed) return { enrolled: true };
    if (!actor.mayEnroll) return reply.code(403).send({ error: 'needs_new_invitation' });
    const pending = await getSetting<string | null>(pool, `totp_pending_${actor.userId}`, null);
    const secret = pending ? unseal(pending) : newTotpSecret();
    if (!pending) await setSetting(pool, `totp_pending_${actor.userId}`, seal(secret));
    return reply.send({ enrolled: false, secret, url: `otpauth://totp/Urna%20Abierta:${encodeURIComponent(actor.name)}?secret=${secret}&issuer=Urna%20Abierta` });
  });

  app.post<{ Body: { code?: unknown } }>('/api/auth/second-factor/verify', { preHandler: beforeSecondFactor }, async (request, reply) => {
    const { actor } = request;
    const { code } = request.body ?? {};
    if (typeof code !== 'string') return reply.code(400).send({ error: 'invalid_request' });
    if (guesses.blocked(actor.userId)) return reply.code(429).send({ error: 'too_many_attempts' });
    guesses.failed(actor.userId);
    let wrong = false;
    let found: pg.QueryResult;
    let sealed: string | null;
    let step: number | null;
    try {
      found = await pool.query('SELECT totp_sealed FROM users WHERE id = $1', [actor.userId]);
      if (!found.rows[0].totp_sealed && !actor.mayEnroll) return reply.code(403).send({ error: 'needs_new_invitation' });
      const pending = await getSetting<string | null>(pool, `totp_pending_${actor.userId}`, null);
      sealed = found.rows[0].totp_sealed ?? pending;
      step = sealed ? totpStep(unseal(sealed), code.replace(/\D/g, '')) : null;
      wrong = step === null;
    } finally {
      if (!wrong) guesses.forgive(actor.userId);
    }
    if (step === null) return reply.code(403).send({ error: 'wrong_code' });
    // Someone who saw the six digits over a shoulder does not get in with them: each code works once, and never one before it.
    const fresh = await pool.query('UPDATE users SET totp_last_step = $2 WHERE id = $1 AND (totp_last_step IS NULL OR totp_last_step < $2) RETURNING 1', [actor.userId, step]);
    if (fresh.rowCount === 0) return reply.code(403).send({ error: 'code_already_used' });
    if (!found.rows[0].totp_sealed) {
      await pool.query('UPDATE users SET totp_sealed = $2 WHERE id = $1', [actor.userId, sealed]);
      await pool.query('DELETE FROM settings WHERE key = $1', [`totp_pending_${actor.userId}`]);
    }
    await pool.query('UPDATE devices SET second_factor_at = now() WHERE id = $1', [actor.deviceId]);
    forgetActors();
    await audit(pool, actor, 'device.second_factor', actor.userId);
    return { ok: true };
  });

  /** This device stops getting in: whoever had its credential, or finds it later on a shared computer, gets nothing. */
  app.post('/api/auth/logout', { preHandler: beforeSecondFactor }, async (request, reply) => {
    keepDevice(request, reply, null);
    await pool.query('UPDATE devices SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [request.actor.deviceId]);
    forgetActors();
    await audit(pool, request.actor, 'device.logged_out', request.actor.userId);
    return { ok: true };
  });

  app.get('/api/me', { preHandler: beforeSecondFactor }, async (request) => {
    const { actor } = request;
    await pool.query('UPDATE devices SET last_seen_at = now() WHERE id = $1', [actor.deviceId]);
    const { profile, chosen, minimum } = await securityProfile(pool);
    const tableIds = actor.assignments.filter((a) => a.role === 'fiscal' && a.table_id).map((a) => a.table_id);
    const tables = await pool.query(
      `SELECT t.id, t.name, t.place, t.unit_id, e.id AS election_id, e.name AS election, e.days, e.status, e.categories, e.time_zone, e.hours,
              (SELECT count(*)::int FROM electors x WHERE x.table_id = t.id) AS total
       FROM polling_tables t JOIN elections e ON e.id = t.election_id
       WHERE t.id = ANY($1) AND e.status NOT IN ('cerrada', 'purgada')
       ORDER BY e.created_at DESC`,
      [tableIds],
    );
    const iso = (day: Date) => day.toISOString().slice(0, 10);
    const now = clock.now();
    const shiftOf = (id: string) => actor.assignments.find((a) => a.role === 'fiscal' && a.table_id === id)?.days?.map(iso) ?? null;
    // Someone may have a different table each day: the one of today, or else the next one. Today where the election is.
    const rank = (row: { id: string; days: Date[]; time_zone: string }) => {
      const days = shiftOf(row.id) ?? row.days.map(iso);
      const today = dayIn(row.time_zone, now);
      return days.includes(today) ? 0 : days.some((day) => day > today) ? 1 : 2;
    };
    const table = [...tables.rows].sort((a, b) => rank(a) - rank(b))[0] ?? null;
    let contact = null;
    let ended = false;
    let deleted: { election: string; tables: string[] } | null = null;
    if (table) {
      // Someone with a phone, or the plan B has nothing to call: the chief of the table, one of the whole election, coordination.
      const chief = await pool.query(
        `SELECT u.name, u.phone FROM role_assignments a JOIN users u ON u.id = a.user_id
         WHERE u.removed_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > now())
           AND ((a.role = 'jefe' AND (a.unit_id = $1 OR (a.unit_id IS NULL AND (a.election_id IS NULL OR a.election_id = $2)))) OR a.role = 'coordinacion')
         ORDER BY (btrim(coalesce(u.phone, '')) <> '') DESC, coalesce(a.role = 'jefe' AND a.unit_id = $1, false) DESC, (a.role = 'jefe') DESC, u.created_at
         LIMIT 1`,
        [table.unit_id, table.election_id],
      );
      contact = chief.rows[0] ?? null;
    } else {
      // Whoever worked an election that just closed is told so, rather than that they have no table yet.
      // Only for a week: after that, someone from the primaries may be waiting for a table in the general election.
      const closed = await pool.query(
        `SELECT 1 FROM role_assignments a JOIN polling_tables t ON t.id = a.table_id JOIN elections e ON e.id = t.election_id
         WHERE a.user_id = $1 AND a.role = 'fiscal' AND e.status IN ('cerrada', 'purgada') AND e.closed_at > now() - interval '7 days' LIMIT 1`,
        [actor.userId],
      );
      ended = closed.rowCount !== 0;
      // Whoever had a table in an election that got deleted hears it, for a week, and their phone lets go of that table.
      const gone = await pool.query(
        `SELECT table_id, election FROM deleted_tables WHERE user_id = $1 AND deleted_at > now() - interval '7 days' ORDER BY deleted_at DESC`,
        [actor.userId],
      );
      if (gone.rows[0]) deleted = { election: gone.rows[0].election, tables: gone.rows.map((row) => row.table_id) };
    }
    return {
      user: { id: actor.userId, name: actor.name },
      roles: actor.roles,
      // What each screen checks: a party can edit what a role allows.
      permissions: actor.permissions,
      main: mainRole(actor.roles),
      secondFactorNeeded: await needsSecondFactor(pool, actor),
      party: await getSetting(pool, 'party', defaultParty()),
      // What a phone needs to ring with the app closed, null while the party has it off.
      closedAlerts: await pushKey(pool),
      security: {
        profile,
        chosen: (await pool.query(`SELECT 1 FROM settings WHERE key = 'security_profile'`)).rowCount === 1,
        // What the party chose, which is what the Security screen starts from: the profile above may be an election's.
        choice: chosen,
        minimum,
        fiscalView: await getSetting(pool, 'fiscal_semaphore', false),
        ...SECURITY_PROFILES[profile],
      },
      table: table && {
        id: table.id,
        name: table.name,
        place: table.place,
        election: table.election,
        electionId: table.election_id,
        status: table.status,
        days: table.days.map(iso),
        shift: shiftOf(table.id),
        categories: table.categories,
        total: table.total,
        timeZone: table.time_zone,
        hours: table.hours,
        schedule: actor.assignments.find((a) => a.role === 'fiscal' && a.table_id === table.id)?.schedule ?? null,
        rollRevision: rollRevision(await tableRoll(pool, table.id)),
      },
      contact,
      ended,
      deleted,
    };
  });
}
