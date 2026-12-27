import type { AISolverOutput, FounderStatus, ServerPublicConfig } from '../types';

export interface SubscriberRecord {
  id: string;
  name: string;
  email: string;
  plan: 'free' | 'pro-lifetime' | 'cosmetics-pack' | 'founder';
  edition: string;
  method: 'upi' | 'itch' | 'promo' | 'native' | 'manual';
  amountINR: number;
  amountUSD: number;
  reference: string;
  status: 'active' | 'pending' | 'revoked';
  createdAt: number;
}

export interface RevenueLedger {
  summary: {
    totalINR: number;
    totalUSD: number;
    pendingINR: number;
    pendingCount: number;
    activeCount: number;
    revokedCount: number;
    totalRecords: number;
    byPlan: Record<string, { count: number; revenueINR: number; revenueUSD: number }>;
  };
  subscribers: SubscriberRecord[];
}

// Founder HMAC Bearer token lives strictly in JS memory (never localStorage / sessionStorage)
let founderBearerToken: string | null = null;
let founderEmailActive: string | null = null;

export function getFounderToken(): string | null {
  return founderBearerToken;
}

export function getFounderEmail(): string | null {
  return founderEmailActive;
}

export function isFounderAuthenticated(): boolean {
  return Boolean(founderBearerToken);
}

function authHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (founderBearerToken) h.Authorization = `Bearer ${founderBearerToken}`;
  return h;
}

export async function fetchServerConfig(): Promise<ServerPublicConfig | null> {
  try {
    const res = await fetch('/api/config');
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean } & Partial<ServerPublicConfig>;
    if (!data.ok) return null;
    return data as ServerPublicConfig;
  } catch {
    return null;
  }
}

export async function claimOrLoginFounder(
  code: string,
  email: string,
): Promise<{ ok: boolean; message?: string; error?: string; email?: string; mode?: string }> {
  try {
    const res = await fetch('/api/founder/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, email }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      token?: string;
      email?: string;
      mode?: string;
      message?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.token) {
      return { ok: false, error: data.error || 'Founder verification failed.' };
    }
    founderBearerToken = data.token;
    founderEmailActive = data.email || email;
    return { ok: true, message: data.message, email: founderEmailActive, mode: data.mode };
  } catch {
    return { ok: false, error: 'Could not reach server API. Check that the backend is running.' };
  }
}

export async function logoutFounder(): Promise<void> {
  try {
    if (founderBearerToken) {
      await fetch('/api/founder/logout', { method: 'POST', headers: authHeaders() });
    }
  } catch {
    // Ignore logout network error
  } finally {
    founderBearerToken = null;
    founderEmailActive = null;
  }
}

export async function fetchFounderStatus(): Promise<FounderStatus | null> {
  if (!founderBearerToken) return null;
  try {
    const res = await fetch('/api/founder/status', { headers: authHeaders() });
    if (res.status === 401) {
      founderBearerToken = null;
      return null;
    }
    if (!res.ok) return null;
    return (await res.json()) as FounderStatus;
  } catch {
    return null;
  }
}

export async function fetchFounderLedger(): Promise<RevenueLedger | null> {
  if (!founderBearerToken) return null;
  try {
    const res = await fetch('/api/founder/ledger', { headers: authHeaders() });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok: boolean } & RevenueLedger;
    return data.ok ? { summary: data.summary, subscribers: data.subscribers } : null;
  } catch {
    return null;
  }
}

export async function founderTestServerAI(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch('/api/founder/test-ai', { method: 'POST', headers: authHeaders() });
    const data = (await res.json()) as { ok: boolean; message: string };
    return { ok: Boolean(data.ok), message: data.message || 'No response.' };
  } catch {
    return { ok: false, message: 'Network error testing server AI.' };
  }
}

export async function founderCreatePromo(note: string): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    const res = await fetch('/api/founder/promo', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ note }),
    });
    const data = (await res.json()) as { ok: boolean; code?: string; error?: string };
    return data;
  } catch {
    return { ok: false, error: 'Failed to create promo code.' };
  }
}

export async function founderUpdateAnnouncement(message: string): Promise<{ ok: boolean; announcement?: string }> {
  try {
    const res = await fetch('/api/founder/announcement', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ message }),
    });
    return (await res.json()) as { ok: boolean; announcement?: string };
  } catch {
    return { ok: false };
  }
}

export async function founderAddSubscriber(payload: {
  name: string;
  email: string;
  plan: SubscriberRecord['plan'];
  method: SubscriberRecord['method'];
  amountINR: number;
  amountUSD: number;
  reference: string;
  status: SubscriberRecord['status'];
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/founder/subscribers', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: 'Network error adding subscriber.' };
  }
}

export async function founderUpdateSubscriber(
  id: string,
  patch: { status?: SubscriberRecord['status']; plan?: SubscriberRecord['plan'] },
): Promise<boolean> {
  try {
    const res = await fetch(`/api/founder/subscribers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function founderDeleteSubscriber(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/founder/subscribers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function recordCheckoutSubscription(payload: {
  name: string;
  email: string;
  plan: SubscriberRecord['plan'];
  edition: string;
  method: 'upi' | 'itch' | 'promo' | 'native';
  reference: string;
  amountINR: number;
  amountUSD: number;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/subscriptions/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function solveViaServerAI(question: string): Promise<AISolverOutput> {
  const res = await fetch('/api/ai/solve', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ question }),
  });
  const data = (await res.json()) as { ok: boolean; output?: AISolverOutput; error?: string };
  if (!res.ok || !data.ok || !data.output) {
    throw new Error(data.error || 'Server AI could not translate that prompt.');
  }
  return data.output;
}

export async function chatViaServerAI(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
): Promise<{ reply: string; suggestedFormulas: string[]; provider: string }> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ messages }),
  });
  const data = (await res.json()) as {
    ok: boolean;
    reply?: string;
    suggestedFormulas?: string[];
    provider?: string;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.reply) {
    throw new Error(data.error || 'Server AI chat failed.');
  }
  return {
    reply: data.reply,
    suggestedFormulas: data.suggestedFormulas || [],
    provider: data.provider || 'ApexNova Server AI',
  };
}

export interface FounderAnalyticsPayload {
  ok: boolean;
  range: string;
  totals: { visits: number; pageViews: number; uniqueDays: number };
  daily: Array<{ day: string; visits: number; pageViews: number }>;
  modes: Record<string, number>;
  mathlabTools: Record<string, number>;
  sources: Record<string, number>;
  rewards: { viewed: number; optedIn: number; declined: number; granted: number };
  adsenseReporting: { connected: boolean; publisherId: string; note: string };
  rewardedProvider: { webhookConfigured: boolean; note: string };
}

export async function fetchFounderAnalytics(
  range: '7d' | '30d' | 'all' = '30d',
): Promise<FounderAnalyticsPayload | null> {
  if (!founderBearerToken) return null;
  try {
    const res = await fetch(`/api/founder/analytics?range=${encodeURIComponent(range)}`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as FounderAnalyticsPayload;
    return data.ok ? data : null;
  } catch {
    return null;
  }
}

export async function fetchRewardsCatalog() {
  const res = await fetch('/api/rewards/catalog');
  return (await res.json()) as {
    ok: boolean;
    catalog: import('../rewards/catalog').RewardDefinition[];
    rewardedProviderConfigured: boolean;
    providerName: string;
    honestyNote: string;
  };
}

export async function fetchRewardsEntitlements(userKey: string) {
  const res = await fetch(`/api/rewards/entitlements?userKey=${encodeURIComponent(userKey)}`);
  return (await res.json()) as {
    ok: boolean;
    entitlements: import('../rewards/catalog').RewardEntitlement[];
  };
}

export async function fetchRewardsHistory(userKey: string) {
  const res = await fetch(`/api/rewards/history?userKey=${encodeURIComponent(userKey)}`);
  return (await res.json()) as {
    ok: boolean;
    history: import('../rewards/catalog').RewardHistoryEntry[];
  };
}

export async function startRewardRequest(userKey: string, rewardId: string) {
  const res = await fetch('/api/rewards/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userKey, rewardId }),
  });
  return (await res.json()) as {
    ok: boolean;
    nonce?: string;
    providerReady?: boolean;
    message?: string;
    error?: string;
  };
}

export async function declineRewardRequest(userKey: string, rewardId: string) {
  await fetch('/api/rewards/decline', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userKey, rewardId }),
  }).catch(() => {});
}

