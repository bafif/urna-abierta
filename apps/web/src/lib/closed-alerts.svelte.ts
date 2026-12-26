import { t } from './i18n.svelte.ts';
import { session } from './session.svelte.ts';

/** Where the service worker finds what to say: it cannot see the texts of the app, nor the language the person chose. */
const WORKER_NOTES = 'urna-notas';
const ALERT_NOTE = 'aviso';

export type ClosedAlertsState = 'off' | 'unsupported' | 'blocked' | 'available' | 'on';

const bytesOf = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
const sameKey = (one: ArrayBuffer | null | undefined, other: Uint8Array) => {
  const bytes = new Uint8Array(one ?? new ArrayBuffer(0));
  return bytes.length === other.length && bytes.every((byte, index) => byte === other[index]);
};

/** Ringing with the app closed, on this device: only where the party turned it on, and only if the person asks. */
class ClosedAlerts {
  state = $state<ClosedAlertsState>('off');

  private get key(): string | null {
    return (session.allows('district.watch') && session.me?.closedAlerts) || null;
  }

  /** On opening: says how it is, and keeps the server up to date, since a browser may change the address by itself. */
  async refresh(): Promise<void> {
    const key = this.key;
    if (!key) {
      this.state = 'off';
      // The party turned it off, or this person no longer looks after tables: the browser forgets it too.
      if ('serviceWorker' in navigator && 'PushManager' in window) await navigator.serviceWorker.getRegistration().then((worker) => worker?.pushManager.getSubscription()).then((found) => found?.unsubscribe()).catch(() => undefined);
      return;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      this.state = 'unsupported';
      return;
    }
    if (Notification.permission === 'denied') {
      this.state = 'blocked';
      return;
    }
    const found = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription().catch(() => null);
    if (!found || Notification.permission !== 'granted') {
      this.state = 'available';
      return;
    }
    this.state = 'on';
    await this.subscribe(key).catch(() => undefined);
  }

  /** From a tap: browsers only ask for the permission then. */
  async turnOn(): Promise<void> {
    const key = this.key;
    if (!key) return;
    if ((await Notification.requestPermission()) !== 'granted') {
      this.state = Notification.permission === 'denied' ? 'blocked' : 'available';
      return;
    }
    await this.subscribe(key);
    this.state = 'on';
  }

  async turnOff(): Promise<void> {
    await session.api('/alerts/closed/device', { method: 'DELETE' });
    await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe();
    this.state = 'available';
  }

  private async subscribe(key: string): Promise<void> {
    await (await caches.open(WORKER_NOTES)).put(ALERT_NOTE, Response.json({ title: t('closedAlerts.ring'), body: t('closedAlerts.ring.text') }));
    const { pushManager } = await navigator.serviceWorker.ready;
    const wanted = bytesOf(key);
    let subscription = await pushManager.getSubscription();
    // Of another installation at this same address: its server can no longer reach this phone.
    if (subscription && !sameKey(subscription.options.applicationServerKey, wanted)) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
    await session.api('/alerts/closed/device', { method: 'PUT', body: { endpoint: subscription.endpoint } });
  }
}

export const closedAlerts = new ClosedAlerts();
