import { createPrivateKey, generateKeyPairSync, sign, type webcrypto } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { audit, authenticated, getSetting, requires, setSetting, watchingDevices } from './actor.ts';

/**
 * Wakes the phones of whoever looks after a table when an urgent alert comes in and the app is closed. A phone can only
 * be woken through the service of whoever made its browser, so the message goes empty: that service learns that there
 * was an alert, never what happened, at which table or who sent it. The app asks the server that when it opens.
 *
 * Off until the party turns it on. Web Push without a body needs no encryption, only a signature that says it is this
 * server (RFC 8292, VAPID), so it takes no library.
 */
interface PushSetting {
  enabled: boolean;
  /** The public point, as the browser takes it, and the private key that signs. They last: changing them would drop every device. */
  publicKey: string;
  privateKey: webcrypto.JsonWebKey;
  /** Where a service can find who runs this server: its own address. */
  subject: string;
}

const SETTING = 'push';
/** An alert that could not be delivered in this long is old news: the app says it anyway on opening. */
const TTL_SECONDS = 15 * 60;
const TIMEOUT_MS = 10_000;
const RETRY_MS = 2_000;

/** The services browsers use. The address comes from a phone: without this list, it could point the server anywhere. */
const SERVICES = [/^fcm\.googleapis\.com$/, /^(\w[\w-]*\.)*push\.services\.mozilla\.com$/, /^(\w[\w-]*\.)*push\.apple\.com$/, /^(\w[\w-]*\.)*notify\.windows\.com$/];

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2_000) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.port === '' && url.username === '' && SERVICES.some((service) => service.test(url.hostname));
  } catch {
    return false;
  }
}

function newKeys(): Pick<PushSetting, 'publicKey' | 'privateKey'> {
  const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, 'base64url'), Buffer.from(jwk.y!, 'base64url')]);
  return { publicKey: point.toString('base64url'), privateKey: jwk };
}

/** What says to a service that it is this server, for twelve hours. */
export function authorization(setting: PushSetting, endpoint: string, now = Date.now()): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const content = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: setting.subject })}`;
  const signature = sign('sha256', Buffer.from(content), { key: createPrivateKey({ key: setting.privateKey, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${content}.${signature.toString('base64url')}, k=${setting.publicKey}`;
}

/** The key a phone needs to ask for this, or null while the party has it off. */
export async function pushKey(pool: pg.Pool): Promise<string | null> {
  const setting = await getSetting<PushSetting | null>(pool, SETTING, null);
  return setting?.enabled ? setting.publicKey : null;
}

export type PushAlert = (table: string, fromDevice: string) => Promise<void>;

/** Wakes whoever looks after that table, except the device the alert came from. It never fails: the open app rings anyway. */
export function pushAlert(pool: pg.Pool, request: typeof fetch = fetch, wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))): PushAlert {
  async function wake(setting: PushSetting, device: string, endpoint: string): Promise<void> {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      if (attempt > 1) await wait(RETRY_MS);
      try {
        const { status } = await request(endpoint, {
          method: 'POST',
          redirect: 'error',
          // The topic makes a phone without signal get one, not a pile of them.
          headers: { authorization: authorization(setting, endpoint), ttl: String(TTL_SECONDS), urgency: 'high', topic: 'aviso' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        // The app was uninstalled, or the permission taken away.
        if (status === 404 || status === 410) await pool.query('DELETE FROM push_subscriptions WHERE device_id = $1 AND endpoint = $2', [device, endpoint]);
        if (status < 500 && status !== 429) {
          if (status >= 400 && status !== 404 && status !== 410) console.error(`avisos: ${new URL(endpoint).hostname} contestó ${status}`);
          return;
        }
      } catch {
        // No way out to that service: once more, and that is it.
      }
    }
    console.error(`avisos: no se pudo despertar un teléfono por ${new URL(endpoint).hostname}`);
  }

  return async (table, fromDevice) => {
    try {
      const setting = await getSetting<PushSetting | null>(pool, SETTING, null);
      if (!setting?.enabled) return;
      const devices = (await watchingDevices(pool, table)).filter((each) => each.id !== fromDevice);
      if (devices.length === 0) return;
      const { rows } = await pool.query('SELECT device_id, endpoint FROM push_subscriptions WHERE device_id = ANY($1)', [devices.map((each) => each.id)]);
      await Promise.all(rows.map((row) => wake(setting, row.device_id, row.endpoint)));
    } catch (error) {
      console.error(`avisos: ${(error as Error).message}`);
    }
  };
}

export function pushRoutes(app: FastifyInstance, pool: pg.Pool): void {
  app.put<{ Body: { enabled?: unknown } }>('/api/alerts/closed', { preHandler: requires(pool, 'security.manage') }, async (request, reply) => {
    const { enabled } = request.body ?? {};
    if (typeof enabled !== 'boolean') return reply.code(400).send({ error: 'invalid_request' });
    const before = await getSetting<PushSetting | null>(pool, SETTING, null);
    if (enabled) await setSetting(pool, SETTING, { ...(before ?? newKeys()), enabled, subject: `https://${request.hostname}` });
    else if (before) {
      await setSetting(pool, SETTING, { ...before, enabled });
      await pool.query('DELETE FROM push_subscriptions');
    }
    if (enabled !== (before?.enabled ?? false)) await audit(pool, request.actor, 'alerts.closed', undefined, { enabled });
    return { key: await pushKey(pool) };
  });

  app.put<{ Body: { endpoint?: unknown } }>('/api/alerts/closed/device', { preHandler: requires(pool, 'district.watch') }, async (request, reply) => {
    const { endpoint } = request.body ?? {};
    if (!isPushEndpoint(endpoint)) return reply.code(400).send({ error: 'unknown_service' });
    if (!(await pushKey(pool))) return reply.code(409).send({ error: 'turned_off' });
    await pool.query('INSERT INTO push_subscriptions (device_id, endpoint) VALUES ($1, $2) ON CONFLICT (device_id) DO UPDATE SET endpoint = $2', [request.actor.deviceId, endpoint]);
    return { ok: true };
  });

  app.delete('/api/alerts/closed/device', { preHandler: authenticated(pool) }, async (request) => {
    await pool.query('DELETE FROM push_subscriptions WHERE device_id = $1', [request.actor.deviceId]);
    return { ok: true };
  });
}
