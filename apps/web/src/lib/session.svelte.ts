import { resolve } from '$app/paths';
import { isRole, permissionsOf, type Permission } from '@urna-abierta/domain';
import { nav } from './nav.svelte.ts';
import { ui, type Theme } from './ui.svelte.ts';

export const API = `${resolve('/')}api`;
const TOKEN_KEY = 'urna-abierta-token';
const ME_KEY = 'urna-abierta-me';
const INVITATION_KEY = 'urna-abierta-invitacion';
/** Someone chose to leave on this device: it does not let itself back in. */
const LEFT_KEY = 'urna-abierta-salio';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** What the server could not read in a file. Its shape depends on the route: each screen checks what it expects. */
    readonly problems: unknown[] = [],
  ) {
    super(code);
  }
}

export interface TableInfo {
  id: string;
  name: string;
  place: string;
  election: string;
  electionId: string;
  status: string;
  days: string[];
  /** The days this person works. Without it, all of them. */
  shift: string[] | null;
  categories: { id: string; name: string; lists: { id: string; name: string }[] }[];
  total: number;
  /** Where the election happens, which says what day it is. */
  timeZone?: string;
  /** Changes when the roll of the table changes on the server. */
  rollRevision?: string;
  /** At what time each day is voted, by day, when the election says it. */
  hours?: Record<string, { open: string; close: string }>;
  /** This person's own times at the table: shift, arrival and meeting point. */
  schedule?: { from?: string; to?: string; arrive?: string; meet?: string } | null;
}

export interface Me {
  user: { id: string; name: string };
  roles: string[];
  /** What this person may do, with the roles as the party edited them. A phone saved before it came works it out from the roles. */
  permissions?: string[];
  main: string | null;
  secondFactorNeeded: boolean;
  party: { name: string; theme: string };
  /** The profile in force: the one chosen, or what an open election asks for, if that is more. */
  security: { profile: string; chosen: boolean; choice?: string; minimum?: string | null; fiscalSeesSemaphore: boolean; fiscalView: boolean; localHoursAfterClose?: number };
  table: TableInfo | null;
  contact: { name: string; phone: string | null } | null;
  /** What this device needs to ring with the app closed. Null while the party has it off. */
  closedAlerts?: string | null;
  /** Has no table because the election they worked already closed. */
  ended?: boolean;
  /** Has no table because the election was deleted while it was prepared: its name, and the tables they had in it. */
  deleted?: { election: string; tables: string[] } | null;
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

class Session {
  ready = $state(false);
  token = $state<string | null>(localStorage.getItem(TOKEN_KEY));
  me = $state.raw<Me | null>(read<Me>(ME_KEY));
  setupNeeded = $state(false);
  setupCode = $state('');
  /** The invitation could not be used: 'used', or 'no_signal' while it can still be tried again. */
  invitationProblem = $state<'used' | 'no_signal' | null>(null);
  /** It just got back in after the browser erased everything: what it had comes again from the server. */
  recovered = false;
  /** This device had access and it was taken away. */
  revoked = $state(false);
  /** The server could not be reached and there is nothing saved to work with. */
  unreachable = $state(false);

  /** Requests with this device's credential. Every part of the app that talks to the server goes through here. */
  fetch: typeof fetch = async (input, init = {}) => {
    const headers = new Headers(init.headers);
    if (this.token) headers.set('authorization', `Bearer ${this.token}`);
    const response = await fetch(input, { ...init, headers });
    if (response.status === 401 && this.token) this.revoked = true;
    return response;
  };

  async api<T = any>(path: string, { method = 'GET', body, raw, type }: { method?: string; body?: unknown; raw?: BodyInit; type?: string } = {}): Promise<T> {
    const response = await this.fetch(`${API}${path}`, {
      method,
      signal: AbortSignal.timeout(raw ? 120_000 : 20_000),
      ...(raw !== undefined ? { body: raw, headers: { 'content-type': type ?? 'application/octet-stream' } } : {}),
      ...(body !== undefined ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}),
    });
    const data = await response.json().catch(() => ({}));
    // The level of care went up meanwhile, an election of another kind opened: the second step comes first, at the start.
    if (response.status === 403 && data.error === 'second_factor_needed' && this.me) {
      this.me = { ...this.me, secondFactorNeeded: true };
      nav.home();
    }
    if (!response.ok) throw new ApiError(response.status, data.error ?? 'failed', data.problems);
    return data as T;
  }

  private setToken(token: string): void {
    this.token = token;
    // Who had this device before is not who has it now, even if the server cannot say yet who that is.
    this.me = null;
    localStorage.removeItem(ME_KEY);
    this.revoked = false;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(LEFT_KEY);
  }

  async start(): Promise<void> {
    const hash = new URLSearchParams(location.hash.slice(1));
    const invitation = hash.get('invitacion');
    if (invitation) localStorage.setItem(INVITATION_KEY, invitation);
    this.setupCode = hash.get('setup') ?? '';
    // The link does not stay in the address or in the history.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    // Someone with their table on the phone starts with what is saved: with bad signal, the server can take long to
    // answer or never do it, and there are people waiting to vote. A link just opened may be someone else's: it goes first.
    if (this.token && this.me && !localStorage.getItem(INVITATION_KEY)) {
      this.ready = true;
      await this.refresh();
      return;
    }
    await this.usePendingInvitation();
    if (!this.token && !localStorage.getItem(LEFT_KEY)) await this.resume();
    await this.refresh();
    this.ready = true;
  }

  /** The browser erased what the app had stored, as Safari does after a week: the server still knows this device. */
  private async resume(): Promise<void> {
    try {
      const { token } = await this.api<{ token: string }>('/auth/resume', { method: 'POST' });
      this.setToken(token);
      this.recovered = true;
    } catch {
      // Someone who never got in here, or no signal: they start as always.
    }
  }

  /** Separate from the start, so that it can be tried again once there is signal. */
  async usePendingInvitation(): Promise<void> {
    const invitation = localStorage.getItem(INVITATION_KEY);
    if (!invitation) return;
    try {
      await this.redeem(invitation);
      this.invitationProblem = null;
      localStorage.removeItem(INVITATION_KEY);
    } catch (error) {
      const refused = error instanceof ApiError && error.status === 410;
      this.invitationProblem = refused ? 'used' : 'no_signal';
      if (refused) localStorage.removeItem(INVITATION_KEY);
    }
  }

  /** An invitation link or the short code of another device. */
  async redeem(token: string): Promise<void> {
    const { token: device } = await this.api<{ token: string }>('/auth/redeem', { method: 'POST', body: { token } });
    this.setToken(device);
  }

  async setup(details: { code: string; name: string; phone: string; accepted: boolean }): Promise<void> {
    const { token } = await this.api<{ token: string }>('/setup', { method: 'POST', body: details });
    this.setToken(token);
    this.setupNeeded = false;
    await this.refresh();
  }

  async refresh(): Promise<void> {
    // At the same time: one after the other, with bad signal, is twice the wait.
    await Promise.all([this.refreshPublic(), this.refreshMe()]);
  }

  private async refreshPublic(): Promise<void> {
    try {
      const open = await this.api<{ setupNeeded: boolean; party: { theme: string }; themes: Theme[] }>('/public');
      this.setupNeeded = open.setupNeeded;
      ui.usePartySettings(open.party, open.themes);
      this.unreachable = false;
    } catch {
      this.unreachable = !this.me;
    }
  }

  /** Only who this is and their table: asked again now and then while a poll watcher works. Says whether the server answered. */
  async refreshMe(): Promise<boolean> {
    if (!this.token) return false;
    try {
      this.me = await this.api<Me>('/me');
      localStorage.setItem(ME_KEY, JSON.stringify(this.me));
      return true;
    } catch (error) {
      // Without signal, what was saved is enough. Only a refusal from the server changes anything.
      if (error instanceof ApiError && error.status === 401) this.revoked = true;
      return false;
    }
  }

  /** Screens show what the server would allow: the permissions, never the name of a role. */
  allows(...permissions: Permission[]): boolean {
    const held = this.me?.permissions ?? permissionsOf((this.me?.roles ?? []).filter(isRole));
    return permissions.some((permission) => held.includes(permission));
  }

  /** The work that opens first, in the same order as the roles: running elections, the system, a district, the traffic light, the numbers, a table. */
  get home(): 'adminHome' | 'more' | 'district' | 'lightHome' | 'numbers' | 'fiscalPlan' | null {
    if (this.allows('election.manage')) return 'adminHome';
    if (this.allows('security.manage')) return 'more';
    if (this.allows('district.watch')) return 'district';
    if (this.allows('semaphore.read')) return 'lightHome';
    if (this.allows('stats.read')) return 'numbers';
    if (this.allows('table.work')) return 'fiscalPlan';
    if (this.allows('users.manage', 'audit.read', 'persons.manage')) return 'more';
    return null;
  }

  /** Logs this device out on the server too, so that its credential is worth nothing even if someone copied it. */
  async logout(): Promise<void> {
    try {
      await this.api('/auth/logout', { method: 'POST' });
    } catch {
      // Without signal it is forgotten here anyway; it stops working after some time unused.
    }
    this.forget();
  }

  /** Forgets this device's access, so that another invitation can be used. Saved marks stay. */
  forget(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ME_KEY);
    localStorage.setItem(LEFT_KEY, '1');
    this.token = null;
    this.me = null;
    this.revoked = false;
  }
}

export const session = new Session();

export const inviteLink = (token: string) => `${location.origin}${resolve('/')}#invitacion=${token}`;
