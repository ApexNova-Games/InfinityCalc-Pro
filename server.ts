import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral HMAC secret (reads env if provided, otherwise secure in-memory random bytes)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const APEXNOVA_AI_URL = 'https://apexnova-ai.ai.studio/app';
const DEFAULT_FOUNDER_EMAIL = 'khamesravansh@gmail.com';
const DEFAULT_UPI_ID = 'surbhibardia@okaxis';
const DATA_DIR = path.join(__dirname, '.data');
const FOUNDER_FILE = path.join(DATA_DIR, 'founder-state.json');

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

interface PersistedFounderState {
  claimedHash?: string;
  claimedSalt?: string;
  promoCodes: Array<{ code: string; note: string; createdAt: number; used: boolean }>;
  subscribers: SubscriberRecord[];
  announcement: string;
}

interface FounderSession {
  tokenId: string;
  email: string;
  createdAt: number;
  expiresAt: number;
}

function loadPersistedState(): PersistedFounderState {
  try {
    if (fs.existsSync(FOUNDER_FILE)) {
      const raw = fs.readFileSync(FOUNDER_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedFounderState>;
      return {
        claimedHash: typeof parsed.claimedHash === 'string' ? parsed.claimedHash : undefined,
        claimedSalt: typeof parsed.claimedSalt === 'string' ? parsed.claimedSalt : undefined,
        promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes.slice(0, 100) : [],
        subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers.slice(0, 500) : [],
        announcement: typeof parsed.announcement === 'string' ? parsed.announcement.slice(0, 200) : '',
      };
    }
  } catch {
    // Fallback to clean in-memory state
  }
  return { promoCodes: [], subscribers: [], announcement: '' };
}

function savePersistedState(state: PersistedFounderState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(FOUNDER_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch {
    // Non-fatal in read-only containers
  }
}

function computeRevenueSummary(subscribers: SubscriberRecord[]) {
  let totalINR = 0;
  let totalUSD = 0;
  let pendingINR = 0;
  let pendingCount = 0;
  let activeCount = 0;
  let revokedCount = 0;
  const byPlan: Record<string, { count: number; revenueINR: number; revenueUSD: number }> = {
    'pro-lifetime': { count: 0, revenueINR: 0, revenueUSD: 0 },
    'cosmetics-pack': { count: 0, revenueINR: 0, revenueUSD: 0 },
    founder: { count: 0, revenueINR: 0, revenueUSD: 0 },
    free: { count: 0, revenueINR: 0, revenueUSD: 0 },
  };
  for (const s of subscribers) {
    if (s.status === 'active') {
      totalINR += s.amountINR;
      totalUSD += s.amountUSD;
      activeCount += 1;
      const bucket = byPlan[s.plan] ?? (byPlan[s.plan] = { count: 0, revenueINR: 0, revenueUSD: 0 });
      bucket.count += 1;
      bucket.revenueINR += s.amountINR;
      bucket.revenueUSD += s.amountUSD;
    } else if (s.status === 'pending') {
      pendingINR += s.amountINR;
      pendingCount += 1;
    } else {
      revokedCount += 1;
    }
  }
  return {
    totalINR,
    totalUSD: Number(totalUSD.toFixed(2)),
    pendingINR,
    pendingCount,
    activeCount,
    revokedCount,
    totalRecords: subscribers.length,
    byPlan,
  };
}

const persistedState = loadPersistedState();
const activeSessions = new Map<string, FounderSession>();
const guestRateBuckets = new Map<string, { count: number; resetAt: number }>();
let totalGuestAiRequests = 0;

function getEnvTrimmed(name: string): string {
  const val = process.env[name];
  return typeof val === 'string' ? val.trim() : '';
}

function getEffectiveUpiId(): string {
  return getEnvTrimmed('UPI_ID') || DEFAULT_UPI_ID;
}

function getEffectiveFounderEmail(): string {
  return getEnvTrimmed('FOUNDER_EMAIL') || DEFAULT_FOUNDER_EMAIL;
}

function hasEnvFounderCode(): boolean {
  return getEnvTrimmed('FOUNDER_CODE').length >= 4;
}

function isFounderClaimed(): boolean {
  return hasEnvFounderCode() || Boolean(persistedState.claimedHash && persistedState.claimedSalt);
}

function hashCode(code: string, salt: string): string {
  return crypto.scryptSync(code, salt, 64).toString('hex');
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyFounderCode(input: string): boolean {
  const candidate = input.trim();
  if (!candidate) return false;

  const envCode = getEnvTrimmed('FOUNDER_CODE');
  if (envCode.length >= 4) {
    return safeEqualString(candidate, envCode);
  }
  if (persistedState.claimedHash && persistedState.claimedSalt) {
    const derived = hashCode(candidate, persistedState.claimedSalt);
    return safeEqualString(derived, persistedState.claimedHash);
  }
  return false;
}

function signToken(session: FounderSession): string {
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyTokenFromReq(req: Request): FounderSession | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx === -1) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqualString(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as FounderSession;
    const stored = activeSessions.get(decoded.tokenId);
    if (!stored || stored.expiresAt < Date.now()) {
      activeSessions.delete(decoded.tokenId);
      return null;
    }
    return stored;
  } catch {
    return null;
  }
}

function requireFounder(req: Request, res: Response, next: NextFunction): void {
  const session = verifyTokenFromReq(req);
  if (!session) {
    res.status(401).json({ ok: false, error: 'Founder authentication required.' });
    return;
  }
  (req as Request & { founderSession?: FounderSession }).founderSession = session;
  next();
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'local';
}

function checkGuestRateLimit(req: Request): { allowed: boolean; remaining: number } {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const maxPerHour = 30;
  let bucket = guestRateBuckets.get(ip);
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + windowMs };
    guestRateBuckets.set(ip, bucket);
  }
  if (bucket.count >= maxPerHour) {
    return { allowed: false, remaining: 0 };
  }
  bucket.count += 1;
  return { allowed: true, remaining: Math.max(0, maxPerHour - bucket.count) };
}

function cleanProviderError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || 'AI request failed.');
  if (/API_KEY_INVALID|API key not valid|invalid.*api.*key|401/i.test(msg)) {
    return 'Configured server API key was rejected by the provider. Update the key in Secrets, add your own BYOK key, or use the Offline Parser.';
  }
  if (/quota|rate.?limit|429/i.test(msg)) {
    return 'Server AI quota reached temporarily. Try again shortly, add your own BYOK key, or use the Offline Parser.';
  }
  return msg.replace(/\{[\s\S]*\}/, '').trim().slice(0, 160) || 'Server AI request failed. Try the Offline Parser or add a BYOK key.';
}

async function runWithServerFallback(
  systemPrompt: string,
  userMessages: Array<{ role: 'user' | 'assistant'; content: string }>,
  jsonMode: boolean,
): Promise<{ text: string; label: string; model: string }> {
  const transcript =
    userMessages.length > 1
      ? userMessages
          .map((m) => `${m.role === 'user' ? 'User' : 'ApexNova AI'}: ${m.content}`)
          .join('\n\n')
      : userMessages[0]?.content || '';
  const attempts: Array<() => Promise<{ text: string; label: string; model: string }>> = [];
  const geminiKey = getEnvTrimmed('GEMINI_API_KEY');
  if (geminiKey) {
    attempts.push(async () => ({
      text: await callServerGemini(systemPrompt, transcript, jsonMode, geminiKey),
      label: 'Google Gemini (Server)',
      model: 'gemini-2.5-flash',
    }));
  }
  const openRouterKey = getEnvTrimmed('OPENROUTER_API_KEY');
  if (openRouterKey) {
    attempts.push(async () => ({
      text: await callOpenAICompatible('openrouter', openRouterKey, systemPrompt, userMessages),
      label: 'OpenRouter (Server)',
      model: 'openrouter/free',
    }));
  }
  const openAiKey = getEnvTrimmed('OPENAI_API_KEY');
  if (openAiKey) {
    attempts.push(async () => ({
      text: await callOpenAICompatible('openai', openAiKey, systemPrompt, userMessages),
      label: 'OpenAI (Server)',
      model: 'gpt-4o-mini',
    }));
  }
  const guestKey = getEnvTrimmed('GUEST_API_KEY');
  if (guestKey && guestKey !== geminiKey) {
    attempts.push(async () => ({
      text: await callServerGemini(systemPrompt, transcript, jsonMode, guestKey),
      label: 'Guest AI Key (Server)',
      model: 'gemini-2.5-flash',
    }));
  }
  let lastErr: unknown = new Error('No server AI key configured.');
  for (const run of attempts) {
    try {
      return await run();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function getAvailableServerAI(): { provider: 'gemini' | 'openai' | 'openrouter' | 'none'; label: string } {
  if (getEnvTrimmed('GEMINI_API_KEY')) return { provider: 'gemini', label: 'Google Gemini (Server)' };
  if (getEnvTrimmed('OPENAI_API_KEY')) return { provider: 'openai', label: 'OpenAI (Server)' };
  if (getEnvTrimmed('OPENROUTER_API_KEY')) return { provider: 'openrouter', label: 'OpenRouter (Server)' };
  if (getEnvTrimmed('GUEST_API_KEY')) return { provider: 'gemini', label: 'Guest AI Key (Server)' };
  return { provider: 'none', label: 'Offline Parser' };
}

const MATH_SYSTEM_PROMPT = `You are ApexNova AI embedded inside InfinityCalc Pro by ApexNova Games.
Convert the user's plain-English word problem into a single exact expression compatible with InfinityCalc Pro's BigInt + Decimal.js engine.
Supported functions & operators: +, -, *, /, ^, %, parentheses, ! (factorial), !! (double factorial), pi(digits) for digits of Pi, fib(n), choose(n,k), perm(n,k), modpow(a,b,m), sqrt(x), cbrt(x), ln(x), log10(x), log2(x), exp(x), sin(x), cos(x), tan(x), constants pi, e, phi.
Do NOT compute giant numbers yourself — only output the exact formula expression!
Respond strictly in valid JSON with this shape:
{"formula":"...","explanation":"...","steps":["step 1","step 2"],"summary":"..."}`;

const CHAT_SYSTEM_PROMPT = `You are ApexNova AI, the friendly, brilliant math & big-number companion inside InfinityCalc Pro by ApexNova Games.
Explain concepts clearly, energetically, and accurately. Whenever a calculation expression would help the user test something in InfinityCalc Pro, include it in backticks like \`2^1000000\`, \`10000!\`, \`pi(5000)\`, \`fib(50000)\`, or \`choose(1000,500)\`.
Keep replies concise, structured, and easy to scan (under 220 words unless asked for more detail).`;

function extractJsonObject(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model returned an unexpected response format.');
  }
}

async function callServerGemini(
  systemPrompt: string,
  userText: string,
  jsonMode: boolean,
  apiKeyOverride?: string,
  modelOverride?: string,
): Promise<string> {
  const apiKey = apiKeyOverride || getEnvTrimmed('GEMINI_API_KEY') || getEnvTrimmed('GUEST_API_KEY');
  if (!apiKey) throw new Error('Server Gemini key is not configured.');
  const model =
    modelOverride && /^gemini-[a-zA-Z0-9._-]+$/.test(modelOverride)
      ? modelOverride
      : 'gemini-2.5-flash';
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const response = await ai.models.generateContent({
    model,
    contents: userText,
    config: {
      systemInstruction: systemPrompt,
      temperature: jsonMode ? 0.2 : 0.65,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  });
  return response.text || '';
}

async function callOpenAICompatible(
  provider: 'openai' | 'openrouter',
  apiKey: string,
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
): Promise<string> {
  const endpoint =
    provider === 'openai'
      ? 'https://api.openai.com/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';
  const model = provider === 'openai' ? 'gpt-4o-mini' : 'openrouter/free';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) {
    throw new Error(`${provider === 'openai' ? 'OpenAI' : 'OpenRouter'} request failed (${res.status}).`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || '';
}

function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Basic security headers (compatible with AI Studio iframe preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public non-secret config status
  app.get('/api/config', (_req, res) => {
    const serverAI = getAvailableServerAI();
    res.json({
      ok: true,
      apexNovaAiUrl: APEXNOVA_AI_URL,
      founderEmailHint: getEffectiveFounderEmail(),
      founderCodeFromEnv: hasEnvFounderCode(),
      founderClaimed: isFounderClaimed(),
      upiId: getEffectiveUpiId(),
      upiFromEnv: Boolean(getEnvTrimmed('UPI_ID')),
      announcement: persistedState.announcement,
      serverAI: {
        available: serverAI.provider !== 'none',
        provider: serverAI.provider,
        label: serverAI.label,
      },
      secretsStatus: {
        hasGeminiKey: Boolean(getEnvTrimmed('GEMINI_API_KEY')),
        hasOpenAIKey: Boolean(getEnvTrimmed('OPENAI_API_KEY')),
        hasOpenRouterKey: Boolean(getEnvTrimmed('OPENROUTER_API_KEY')),
        hasGuestKey: Boolean(getEnvTrimmed('GUEST_API_KEY')),
        hasFounderCode: hasEnvFounderCode(),
        hasFounderEmail: Boolean(getEnvTrimmed('FOUNDER_EMAIL')),
        hasUpiId: Boolean(getEnvTrimmed('UPI_ID')),
      },
    });
  });

  // Founder claim / sign-in (env FOUNDER_CODE takes priority; first-run claim fallback if unset)
  app.post('/api/founder/claim', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const emailInput = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const expectedEmail = getEffectiveFounderEmail().toLowerCase();

    if (code.length < 4 || code.length > 128) {
      res.status(400).json({ ok: false, error: 'Founder code must be between 4 and 128 characters.' });
      return;
    }

    const envActive = hasEnvFounderCode();
    let mode: 'verified' | 'claimed' = 'verified';

    if (envActive) {
      if (!verifyFounderCode(code)) {
        res.status(403).json({ ok: false, error: 'Invalid Founder code. Check FOUNDER_CODE in Secrets.' });
        return;
      }
    } else if (!persistedState.claimedHash || !persistedState.claimedSalt) {
      // First-run Founder setup & atomic claim when FOUNDER_CODE secret isn't set yet
      const salt = crypto.randomBytes(16).toString('hex');
      persistedState.claimedSalt = salt;
      persistedState.claimedHash = hashCode(code, salt);
      savePersistedState(persistedState);
      mode = 'claimed';
    } else {
      if (!verifyFounderCode(code)) {
        res.status(403).json({ ok: false, error: 'Incorrect Founder code.' });
        return;
      }
    }

    const tokenId = crypto.randomUUID();
    const session: FounderSession = {
      tokenId,
      email: emailInput || expectedEmail,
      createdAt: Date.now(),
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    };
    activeSessions.set(tokenId, session);

    res.json({
      ok: true,
      mode,
      token: signToken(session),
      email: session.email,
      isPrimaryOwner: session.email === expectedEmail,
      expiresAt: session.expiresAt,
      message:
        mode === 'claimed'
          ? 'Founder code claimed & hashed on server. Add FOUNDER_CODE in Secrets before public deployment.'
          : 'Founder Account verified! All paid features, themes, wallpapers, icons & AI priority unlocked.',
    });
  });

  app.post('/api/founder/logout', requireFounder, (req, res) => {
    const sess = (req as Request & { founderSession?: FounderSession }).founderSession;
    if (sess) activeSessions.delete(sess.tokenId);
    res.json({ ok: true });
  });

  app.get('/api/founder/status', requireFounder, (req, res) => {
    const sess = (req as Request & { founderSession?: FounderSession }).founderSession;
    res.json({
      ok: true,
      email: sess?.email || getEffectiveFounderEmail(),
      upiId: getEffectiveUpiId(),
      totalGuestAiRequests,
      activeFounderSessions: activeSessions.size,
      announcement: persistedState.announcement,
      promoCodes: persistedState.promoCodes,
      secrets: [
        { name: 'GEMINI_API_KEY', set: Boolean(getEnvTrimmed('GEMINI_API_KEY')), purpose: 'Powers server-side ApexNova AI & Translator' },
        { name: 'OPENAI_API_KEY', set: Boolean(getEnvTrimmed('OPENAI_API_KEY')), purpose: 'Optional OpenAI fallback provider' },
        { name: 'OPENROUTER_API_KEY', set: Boolean(getEnvTrimmed('OPENROUTER_API_KEY')), purpose: 'Optional OpenRouter fallback provider' },
        { name: 'GUEST_API_KEY', set: Boolean(getEnvTrimmed('GUEST_API_KEY')), purpose: 'Dedicated guest quota AI key' },
        { name: 'FOUNDER_CODE', set: hasEnvFounderCode(), purpose: 'Locks Founder Console via environment secret' },
        { name: 'FOUNDER_EMAIL', set: Boolean(getEnvTrimmed('FOUNDER_EMAIL')), purpose: 'Displays your verified owner email hint' },
        { name: 'UPI_ID', set: Boolean(getEnvTrimmed('UPI_ID')), purpose: 'Drives live Web & itch.io QR checkout' },
      ],
    });
  });

  app.post('/api/founder/test-ai', requireFounder, async (_req, res) => {
    const serverAI = getAvailableServerAI();
    if (serverAI.provider === 'none') {
      res.json({ ok: false, message: 'No server-side AI key is configured in Secrets yet.' });
      return;
    }
    try {
      const start = Date.now();
      const result = await runWithServerFallback(
        'Reply with the single word: READY',
        [{ role: 'user', content: 'Ping' }],
        false,
      );
      res.json({
        ok: true,
        provider: result.label,
        latencyMs: Date.now() - start,
        message: `${result.label} responded in ${Date.now() - start} ms (${result.text.trim().slice(0, 24)}).`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        message: cleanProviderError(err),
      });
    }
  });

  app.post('/api/founder/promo', requireFounder, (req, res) => {
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 60) : 'Founder Supporter Key';
    const part = () => crypto.randomBytes(2).toString('hex').toUpperCase();
    const code = `APEX-${part()}-${part()}`;
    persistedState.promoCodes.unshift({ code, note, createdAt: Date.now(), used: false });
    persistedState.promoCodes = persistedState.promoCodes.slice(0, 50);
    savePersistedState(persistedState);
    res.json({ ok: true, code, promoCodes: persistedState.promoCodes });
  });

  // Real Subscriptions & Revenue Ledger (Founder-only read/manage)
  app.get('/api/founder/ledger', requireFounder, (_req, res) => {
    res.json({
      ok: true,
      summary: computeRevenueSummary(persistedState.subscribers),
      subscribers: persistedState.subscribers,
    });
  });

  app.post('/api/founder/subscribers', requireFounder, (req, res) => {
    const body = req.body ?? {};
    const validPlans = new Set(['free', 'pro-lifetime', 'cosmetics-pack', 'founder']);
    const validMethods = new Set(['upi', 'itch', 'promo', 'native', 'manual']);
    const validStatuses = new Set(['active', 'pending', 'revoked']);
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : 'Customer';
    const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
    const plan = validPlans.has(body.plan) ? (body.plan as SubscriberRecord['plan']) : 'pro-lifetime';
    const method = validMethods.has(body.method) ? (body.method as SubscriberRecord['method']) : 'manual';
    const status = validStatuses.has(body.status) ? (body.status as SubscriberRecord['status']) : 'active';
    const amountINR = Math.max(0, Math.min(1000000, Number(body.amountINR) || 0));
    const amountUSD = Math.max(0, Math.min(100000, Number(body.amountUSD) || 0));
    const reference = typeof body.reference === 'string' ? body.reference.trim().slice(0, 48) : `MAN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const rec: SubscriberRecord = {
      id: crypto.randomUUID(),
      name: name || 'Customer',
      email,
      plan,
      edition: typeof body.edition === 'string' ? body.edition.trim().slice(0, 32) : 'web',
      method,
      amountINR,
      amountUSD,
      reference,
      status,
      createdAt: Date.now(),
    };
    persistedState.subscribers.unshift(rec);
    persistedState.subscribers = persistedState.subscribers.slice(0, 500);
    savePersistedState(persistedState);
    res.json({ ok: true, subscriber: rec, summary: computeRevenueSummary(persistedState.subscribers) });
  });

  app.patch('/api/founder/subscribers/:id', requireFounder, (req, res) => {
    const target = persistedState.subscribers.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Subscriber record not found.' });
      return;
    }
    const validPlans = new Set(['free', 'pro-lifetime', 'cosmetics-pack', 'founder']);
    const validStatuses = new Set(['active', 'pending', 'revoked']);
    if (req.body?.status && validStatuses.has(req.body.status)) {
      target.status = req.body.status;
    }
    if (req.body?.plan && validPlans.has(req.body.plan)) {
      target.plan = req.body.plan;
    }
    savePersistedState(persistedState);
    res.json({ ok: true, subscriber: target, summary: computeRevenueSummary(persistedState.subscribers) });
  });

  app.delete('/api/founder/subscribers/:id', requireFounder, (req, res) => {
    const idx = persistedState.subscribers.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Subscriber record not found.' });
      return;
    }
    persistedState.subscribers.splice(idx, 1);
    savePersistedState(persistedState);
    res.json({ ok: true, summary: computeRevenueSummary(persistedState.subscribers) });
  });

  // Public checkout recording endpoint (records real UPI / itch.io / native unlocks into ledger)
  app.post('/api/subscriptions/record', (req, res) => {
    const body = req.body ?? {};
    const method = ['upi', 'itch', 'promo', 'native'].includes(body.method)
      ? (body.method as SubscriberRecord['method'])
      : 'upi';
    const plan = ['free', 'pro-lifetime', 'cosmetics-pack', 'founder'].includes(body.plan)
      ? (body.plan as SubscriberRecord['plan'])
      : 'pro-lifetime';
    const reference = typeof body.reference === 'string' ? body.reference.trim().slice(0, 48) : '';
    const isMatchedPromo =
      method === 'itch' || method === 'promo'
        ? persistedState.promoCodes.some((p) => p.code === reference.toUpperCase())
        : false;

    const rec: SubscriberRecord = {
      id: crypto.randomUUID(),
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 80) : 'Web Buyer',
      email: typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '',
      plan,
      edition: typeof body.edition === 'string' ? body.edition.trim().slice(0, 32) : 'web',
      method,
      amountINR: Math.max(0, Math.min(10000, Number(body.amountINR) || 0)),
      amountUSD: Math.max(0, Math.min(1000, Number(body.amountUSD) || 0)),
      reference: reference || 'DIRECT',
      // UPI UTRs enter the pending review queue until Founder approves; matched promo keys activate immediately
      status: method === 'upi' ? 'pending' : isMatchedPromo || method === 'native' ? 'active' : 'pending',
      createdAt: Date.now(),
    };
    persistedState.subscribers.unshift(rec);
    persistedState.subscribers = persistedState.subscribers.slice(0, 500);
    savePersistedState(persistedState);
    res.json({ ok: true, id: rec.id, status: rec.status });
  });

  app.post('/api/founder/announcement', requireFounder, (req, res) => {
    const msg = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 180) : '';
    persistedState.announcement = msg;
    savePersistedState(persistedState);
    res.json({ ok: true, announcement: persistedState.announcement });
  });

  app.post('/api/promo/verify', (req, res) => {
    const raw = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!/^APEX-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(raw)) {
      res.status(400).json({ ok: false, error: 'Use format APEX-XXXX-XXXX.' });
      return;
    }
    const found = persistedState.promoCodes.find((p) => p.code === raw);
    if (found) {
      found.used = true;
      savePersistedState(persistedState);
      res.json({ ok: true, verified: true, message: `Verified Founder key (${found.note}).` });
      return;
    }
    res.json({ ok: true, verified: false, message: 'Format valid — activated locally for itch.io edition.' });
  });

  // Server-side AI Math Formula Translator (supports Guest free quota via server key + Founder unlimited)
  app.post('/api/ai/solve', async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question || question.length > 1000) {
      res.status(400).json({ ok: false, error: 'Enter a math question (up to 1,000 characters).' });
      return;
    }

    const isFounder = Boolean(verifyTokenFromReq(req));
    if (!isFounder) {
      const rl = checkGuestRateLimit(req);
      if (!rl.allowed) {
        res.status(429).json({
          ok: false,
          error: 'Hourly Guest AI limit reached. Add your own BYOK key in Settings or use the instant Offline Parser.',
        });
        return;
      }
      totalGuestAiRequests += 1;
    }

    const serverAI = getAvailableServerAI();
    if (serverAI.provider === 'none') {
      res.status(503).json({ ok: false, error: 'No server AI key configured. Use Offline Parser or add a BYOK key.' });
      return;
    }

    try {
      const result = await runWithServerFallback(
        MATH_SYSTEM_PROMPT,
        [{ role: 'user', content: question }],
        true,
      );
      const json = extractJsonObject(result.text);
      const formula = typeof json.formula === 'string' ? json.formula.trim() : '';
      if (!formula) {
        res.status(502).json({ ok: false, error: 'AI did not return a calculator formula. Try rephrasing.' });
        return;
      }
      res.json({
        ok: true,
        output: {
          formula,
          explanation: typeof json.explanation === 'string' ? json.explanation : 'Translated by ApexNova server AI.',
          steps: Array.isArray(json.steps) ? json.steps.map((s) => String(s)).slice(0, 8) : [],
          summary: typeof json.summary === 'string' ? json.summary : 'Send this formula to the local zero-timeout engine.',
          provider: isFounder ? `${result.label} · Founder Priority` : `${result.label} · Free Guest`,
          model: result.model,
        },
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: cleanProviderError(err),
      });
    }
  });

  // Server-side interactive ApexNova AI Chat Tutor & Result Explainer
  app.post('/api/ai/chat', async (req, res) => {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const safeMessages = rawMessages
      .filter((m: unknown): m is { role: 'user' | 'assistant'; content: string } => {
        if (!m || typeof m !== 'object') return false;
        const obj = m as Record<string, unknown>;
        return (obj.role === 'user' || obj.role === 'assistant') && typeof obj.content === 'string' && obj.content.trim().length > 0;
      })
      .slice(-10)
      .map((m: { role: 'user' | 'assistant'; content: string }) => ({
        role: m.role,
        content: m.content.trim().slice(0, 1200),
      }));

    if (safeMessages.length === 0) {
      res.status(400).json({ ok: false, error: 'Send a message to start chatting.' });
      return;
    }

    const isFounder = Boolean(verifyTokenFromReq(req));
    if (!isFounder) {
      const rl = checkGuestRateLimit(req);
      if (!rl.allowed) {
        res.status(429).json({
          ok: false,
          error: 'Hourly Guest AI limit reached. Add your own BYOK key in Settings or open ApexNova AI.',
        });
        return;
      }
      totalGuestAiRequests += 1;
    }

    const serverAI = getAvailableServerAI();
    if (serverAI.provider === 'none') {
      res.status(503).json({ ok: false, error: 'Server AI is not configured yet.' });
      return;
    }

    try {
      const result = await runWithServerFallback(CHAT_SYSTEM_PROMPT, safeMessages, false);
      const reply = result.text;

      // Extract backtick formulas users can one-tap calculate
      const formulas: string[] = [];
      const re = /`([^`]{2,48})`/g;
      let match: RegExpExecArray | null;
      while ((match = re.exec(reply)) !== null && formulas.length < 4) {
        const f = match[1].trim();
        if (/^[0-9a-zA-Z().,+\-*/^%! ]+$/.test(f) && /[0-9!^()]/.test(f) && !formulas.includes(f)) {
          formulas.push(f);
        }
      }

      res.json({
        ok: true,
        reply: reply.trim(),
        suggestedFormulas: formulas,
        provider: isFounder ? `${result.label} · Founder` : result.label,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: cleanProviderError(err),
      });
    }
  });

  const cleanByokError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err || 'Gemini request failed.');
    if (/API_KEY_INVALID|API key not valid|invalid.*api.*key|401/i.test(msg)) {
      return 'That Gemini API key was rejected. Double-check the key in Google AI Studio and try again.';
    }
    return cleanProviderError(err);
  };

  // Server-side proxy for user-supplied Gemini BYOK connection tests (keeps all Gemini SDK calls off the browser)
  app.post('/api/ai/byok/test', async (req, res) => {
    const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const model = typeof req.body?.model === 'string' ? req.body.model.trim() : 'gemini-2.5-flash';
    if (!apiKey) {
      res.status(400).json({ ok: false, error: 'Please enter an API key first.' });
      return;
    }
    if (!/^gemini-[a-zA-Z0-9._-]+$/.test(model)) {
      res.status(400).json({ ok: false, error: 'Invalid Gemini model name.' });
      return;
    }
    try {
      await callServerGemini('Reply with {"status":"ok"}', 'Ping', true, apiKey, model);
      res.json({ ok: true, message: `Connected to gemini (${model}) successfully.` });
    } catch (err) {
      res.status(502).json({ ok: false, error: cleanByokError(err) });
    }
  });

  // Server-side proxy for user-supplied Gemini BYOK math translation (keeps all Gemini SDK calls off the browser)
  app.post('/api/ai/byok/solve', async (req, res) => {
    const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const model = typeof req.body?.model === 'string' ? req.body.model.trim() : 'gemini-2.5-flash';
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!apiKey) {
      res.status(400).json({ ok: false, error: 'Please enter an API key first.' });
      return;
    }
    if (!question || question.length > 1000) {
      res.status(400).json({ ok: false, error: 'Enter a math question (up to 1,000 characters).' });
      return;
    }
    if (!/^gemini-[a-zA-Z0-9._-]+$/.test(model)) {
      res.status(400).json({ ok: false, error: 'Invalid Gemini model name.' });
      return;
    }
    try {
      const text = await callServerGemini(MATH_SYSTEM_PROMPT, question, true, apiKey, model);
      res.json({ ok: true, text });
    } catch (err) {
      res.status(502).json({ ok: false, error: cleanByokError(err) });
    }
  });

  return app;
}

async function main() {
  const app = createApp();

  if (IS_PROD) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client even with hmr/ws disabled, which attempts a dead WebSocket connection.
    // Serve a clean no-WebSocket client shim supporting style injection and no-op HMR context.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheets = new Map();
export function updateStyle(id, content) {
  let style = sheets.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheets.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheets.get(id);
  if (style) {
    document.head.removeChild(style);
    sheets.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (!url.startsWith('.') && !url.startsWith('/'))) return url;
  const idx = url.indexOf('?');
  const hashIdx = url.indexOf('#');
  const base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const hash = hashIdx >= 0 ? url.slice(hashIdx) : '';
  return idx >= 0
    ? base.slice(0, idx) + '?' + queryToInject + '&' + base.slice(idx + 1) + hash
    : base + '?' + queryToInject + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay {}
`);
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`InfinityCalc Pro server running on http://${HOST}:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
