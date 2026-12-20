import type { AIProviderId, AISolverOutput } from '../types';

const SYSTEM_PROMPT = `You are a math formula translator inside InfinityCalc Pro.
Convert the user's plain-English word problem into a single exact expression compatible with InfinityCalc Pro's BigInt + Decimal.js engine.
Supported functions & operators: +, -, *, /, ^, %, parentheses, ! (factorial), !! (double factorial), pi(digits) for digits of Pi, fib(n), choose(n,k), perm(n,k), modpow(a,b,m), sqrt(x), cbrt(x), ln(x), log10(x), log2(x), exp(x), sin(x), cos(x), tan(x), constants pi, e, phi.
Do NOT compute giant numbers yourself — only output the exact formula expression for the calculator engine!
Respond strictly in valid JSON with this shape:
{"formula":"...","explanation":"...","steps":["step 1","step 2"],"summary":"..."}`;

function extractJson(text: string): Record<string, unknown> {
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
    throw new Error('Provider returned an unexpected format. Try rephrasing or switching models.');
  }
}

async function callProvider(
  provider: AIProviderId,
  apiKey: string,
  model: string,
  userPrompt: string,
  testMode = false,
): Promise<string> {
  const key = apiKey.trim();
  if (!key) throw new Error('Please enter an API key first.');

  if (provider === 'gemini') {
    const endpoint = testMode ? '/api/ai/byok/test' : '/api/ai/byok/solve';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        testMode ? { apiKey: key, model } : { apiKey: key, model, question: userPrompt },
      ),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      text?: string;
      message?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Gemini error (${res.status}): ${res.statusText}`);
    }
    return testMode ? '{"status":"ok"}' : data.text ?? '';
  }

  const endpoint =
    provider === 'openai'
      ? 'https://api.openai.com/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${key}`,
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'InfinityCalc Pro by ApexNova Games';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: testMode ? 'Reply strictly with {"status":"ok"}' : SYSTEM_PROMPT },
        { role: 'user', content: testMode ? 'Ping' : userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`${provider === 'openai' ? 'OpenAI' : 'OpenRouter'} error (${res.status}): ${errText.slice(0, 180) || res.statusText}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? '';
}

export async function testBYOKConnection(
  provider: AIProviderId,
  apiKey: string,
  model: string,
): Promise<{ ok: boolean; message: string }> {
  try {
    await callProvider(provider, apiKey, model, 'ping', true);
    return { ok: true, message: `Connected to ${provider} (${model}) successfully.` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Connection failed.',
    };
  }
}

export async function solveMathWordProblem(
  provider: AIProviderId,
  apiKey: string,
  model: string,
  question: string,
): Promise<AISolverOutput> {
  const raw = await callProvider(provider, apiKey, model, question, false);
  const json = extractJson(raw);
  const formula = typeof json.formula === 'string' ? json.formula.trim() : '';
  if (!formula) {
    throw new Error('Could not extract a calculator formula from the response.');
  }
  return {
    formula,
    explanation: typeof json.explanation === 'string' ? json.explanation : 'Translated into exact calculator notation.',
    steps: Array.isArray(json.steps) ? json.steps.map((s) => String(s)) : [],
    summary: typeof json.summary === 'string' ? json.summary : 'Send this formula to the zero-timeout engine for exact digits.',
    provider,
    model,
  };
}
