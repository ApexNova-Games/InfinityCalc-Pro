import Decimal from 'decimal.js';
import type { CalcResult, PiMatch } from '../types';

export interface EngineOptions {
  angleMode?: 'RAD' | 'DEG';
  precision?: number;
  previewLimit?: number;
  ansValue?: string;
  memValue?: string;
  timeoutMs?: number;
  onProgress?: (phase: string, percent?: number) => void;
  shouldCancel?: () => boolean;
}

export interface ComputedOutput {
  result: CalcResult;
  fullText: string;
}

// Configure generous Decimal.js limits without hitting Infinity
Decimal.set({
  precision: 120,
  toExpNeg: -9,
  toExpPos: 30,
  maxE: 9_000_000_000_000_000,
  minE: -9_000_000_000_000_000,
});

const BIG_INT_HARD_MAX_EXACT_DIGITS = 2_500_000;
const CHUDNOVSKY_C3_OVER_24 = 10939058860032000n;
const CHUDNOVSKY_A = 13591409n;
const CHUDNOVSKY_B = 545140134n;

let activeDeadlineMs = 0;

/** Throw when user requested cancellation or calculation exceeded safe timeout. */
function checkCancel(opts: EngineOptions): void {
  if (opts.shouldCancel && opts.shouldCancel()) {
    throw new Error('Calculation cancelled by user.');
  }
  if (activeDeadlineMs > 0 && performance.now() > activeDeadlineMs) {
    throw new Error('Calculation exceeded safe time limit and was stopped. Try a smaller input or lower precision.');
  }
}

/** Fast integer square root using Newton's method on BigInt. */
export function isqrt(n: bigint): bigint {
  if (n < 0n) throw new Error('Square root of negative integer is undefined.');
  if (n < 2n) return n;
  // Initial guess from bit length
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** Binary-splitting product of consecutive integers [lo..hi] (inclusive). */
function rangeProduct(lo: bigint, hi: bigint, opts: EngineOptions): bigint {
  if (lo > hi) return 1n;
  if (lo === hi) return lo;
  if (hi - lo <= 16n) {
    let p = 1n;
    for (let i = lo; i <= hi; i++) p *= i;
    return p;
  }
  const mid = (lo + hi) >> 1n;
  if (hi - lo > 4000n) checkCancel(opts);
  return rangeProduct(lo, mid, opts) * rangeProduct(mid + 1n, hi, opts);
}

/** Binary-splitting product of integers with step 2 starting at lo up to hi. */
function rangeProductStep2(lo: bigint, hi: bigint, opts: EngineOptions): bigint {
  if (lo > hi) return 1n;
  if (lo === hi) return lo;
  if (hi - lo <= 32n) {
    let p = 1n;
    for (let i = lo; i <= hi; i += 2n) p *= i;
    return p;
  }
  const count = (hi - lo) / 2n;
  const mid = lo + (count >> 1n) * 2n;
  if (count > 2000n) checkCancel(opts);
  return rangeProductStep2(lo, mid, opts) * rangeProductStep2(mid + 2n, hi, opts);
}

/** Exact BigInt factorial using binary-splitting product tree with 2-factor swing. */
export function bigFactorial(n: number, opts: EngineOptions = {}): bigint {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Factorial requires a non-negative integer.');
  }
  if (n <= 1) return 1n;
  if (n <= 20) {
    let acc = 1n;
    for (let i = 2; i <= n; i++) acc *= BigInt(i);
    return acc;
  }

  opts.onProgress?.(`Computing ${n.toLocaleString()}! via binary-splitting product tree...`, 15);
  const chunks = Math.max(1, Math.min(12, Math.floor(n / 8000)));
  if (chunks === 1) {
    return rangeProduct(2n, BigInt(n), opts);
  }

  const step = Math.ceil(n / chunks);
  const partials: bigint[] = [];
  for (let i = 0; i < chunks; i++) {
    checkCancel(opts);
    const lo = i === 0 ? 2 : i * step + 1;
    const hi = Math.min(n, (i + 1) * step);
    if (lo <= hi) {
      partials.push(rangeProduct(BigInt(lo), BigInt(hi), opts));
    }
    opts.onProgress?.(
      `Building product tree (${Math.round(((i + 1) / chunks) * 72)}%)...`,
      Math.min(72, Math.round(((i + 1) / chunks) * 72)),
    );
  }

  // Combine pairwise so operand sizes remain balanced
  let level = partials;
  let round = 0;
  while (level.length > 1) {
    checkCancel(opts);
    const next: bigint[] = [];
    for (let i = 0; i < level.length; i += 2) {
      if (i + 1 < level.length) next.push(level[i] * level[i + 1]);
      else next.push(level[i]);
    }
    level = next;
    round++;
    opts.onProgress?.(
      `Multiplying balanced tree stage ${round}...`,
      Math.min(92, 72 + round * 5),
    );
  }
  return level[0] ?? 1n;
}

/** Exact double factorial n!! = n * (n-2) * (n-4) ... */
export function bigDoubleFactorial(n: number, opts: EngineOptions = {}): bigint {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Double factorial requires a non-negative integer.');
  }
  if (n <= 1) return 1n;
  const lo = n % 2 === 0 ? 2n : 3n;
  return rangeProductStep2(lo, BigInt(n), opts);
}

/** Fast-doubling Fibonacci returning exact BigInt F(n). */
export function bigFibonacci(n: number, opts: EngineOptions = {}): bigint {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Fibonacci requires a non-negative integer.');
  }
  if (n === 0) return 0n;
  if (n <= 2) return 1n;
  opts.onProgress?.(`Computing Fibonacci(${n.toLocaleString()}) via fast doubling...`, 30);

  const bits = n.toString(2);
  let a = 0n; // F(k)
  let b = 1n; // F(k+1)
  for (let i = 0; i < bits.length; i++) {
    if (i % 4 === 0) checkCancel(opts);
    const c = a * ((b << 1n) - a);
    const d = a * a + b * b;
    if (bits[i] === '1') {
      a = d;
      b = c + d;
    } else {
      a = c;
      b = d;
    }
  }
  opts.onProgress?.(`Formatting Fibonacci(${n.toLocaleString()}) digits...`, 90);
  return a;
}

/** Exact binomial coefficient C(n, k) using balanced product trees. */
export function bigChoose(n: number, k: number, opts: EngineOptions = {}): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
    throw new Error('choose(n, k) requires integers with 0 <= k <= n.');
  }
  const r = Math.min(k, n - k);
  if (r === 0) return 1n;
  if (r === 1) return BigInt(n);
  opts.onProgress?.(`Computing C(${n.toLocaleString()}, ${r.toLocaleString()})...`, 40);
  const num = rangeProduct(BigInt(n - r + 1), BigInt(n), opts);
  const den = rangeProduct(2n, BigInt(r), opts);
  return num / den;
}

/** Exact permutation count P(n, k). */
export function bigPerm(n: number, k: number, opts: EngineOptions = {}): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
    throw new Error('perm(n, k) requires integers with 0 <= k <= n.');
  }
  if (k === 0) return 1n;
  return rangeProduct(BigInt(n - k + 1), BigInt(n), opts);
}

/** Fast modular exponentiation a^b mod m. */
export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod <= 0n) throw new Error('Modulus must be positive.');
  if (exp < 0n) throw new Error('Negative exponent not supported for modpow.');
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if ((e & 1n) === 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

/** Exact Pi generator using Chudnovsky binary-splitting with native BigInt. */
export function computePiDigits(digits: number, opts: EngineOptions = {}): string {
  const d = Math.max(1, Math.min(250_000, Math.floor(digits)));
  if (d <= 20) {
    return '3.14159265358979323846'.slice(0, d + 2);
  }

  const guardDigits = 16;
  const totalPrecision = d + guardDigits;
  // Each Chudnovsky term yields ~14.181647462725477 decimal digits
  const terms = Math.floor(totalPrecision / 14.181647462725477) + 2;

  opts.onProgress?.(`Running Chudnovsky series (${terms.toLocaleString()} terms)...`, 15);

  let doneLeaves = 0;
  const reportEvery = Math.max(16, Math.floor(terms / 12));

  function bs(a: number, b: number): [bigint, bigint, bigint] {
    if (b - a === 1) {
      let p: bigint;
      let q: bigint;
      if (a === 0) {
        p = 1n;
        q = 1n;
      } else {
        const A = BigInt(a);
        p = (6n * A - 5n) * (2n * A - 1n) * (6n * A - 1n);
        q = A * A * A * CHUDNOVSKY_C3_OVER_24;
      }
      let t = p * (CHUDNOVSKY_A + CHUDNOVSKY_B * BigInt(a));
      if ((a & 1) === 1) t = -t;
      doneLeaves++;
      if (doneLeaves % reportEvery === 0) {
        checkCancel(opts);
        opts.onProgress?.(
          `Chudnovsky binary split (${Math.min(72, Math.round((doneLeaves / terms) * 72))}%)...`,
          Math.min(72, Math.round((doneLeaves / terms) * 72)),
        );
      }
      return [p, q, t];
    }
    const m = (a + b) >> 1;
    const [pam, qam, tam] = bs(a, m);
    const [pmb, qmb, tmb] = bs(m, b);
    const p = pam * pmb;
    const q = qam * qmb;
    const t = qmb * tam + pam * tmb;
    return [p, q, t];
  }

  const [, q, t] = bs(0, terms);
  checkCancel(opts);
  opts.onProgress?.(`Computing √10005 to ${d.toLocaleString()} digits...`, 80);

  const scale = 10n ** BigInt(totalPrecision);
  const sqrt10005 = isqrt(10005n * scale * scale);
  opts.onProgress?.(`Final high-precision division...`, 92);

  const piScaled = (q * 426880n * sqrt10005) / t;
  const raw = piScaled.toString();
  // raw starts with "314159..."
  const frac = raw.slice(1, 1 + d);
  return `3.${frac}`;
}

/** Deterministic-enough Miller-Rabin primality test for arbitrarily large BigInt. */
export function isProbablePrime(n: bigint): boolean {
  if (n < 2n) return false;
  const smallPrimes = [
    2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n,
  ];
  for (const p of smallPrimes) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }

  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }

  const bases = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (const a of bases) {
    if (a >= n - 1n) continue;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}

/** Find a probable prime with at least targetDigits digits (or >= custom start). */
export function huntLargePrime(
  targetDigits: number,
  startFrom?: string,
  onProgress?: (tested: number, candidatePreview: string) => void,
  shouldCancel?: () => boolean,
): { prime: string; digits: number; tested: number } {
  const digits = Math.max(2, Math.min(350, Math.floor(targetDigits)));
  let candidate: bigint;

  if (startFrom && /^\d+$/.test(startFrom.trim())) {
    candidate = BigInt(startFrom.trim());
  } else {
    // Construct a random-feeling odd number with exact digit length using Date + Math.random
    let seed = String(Math.floor(1 + Math.random() * 8));
    for (let i = 1; i < digits - 1; i++) {
      seed += String(Math.floor(Math.random() * 10));
    }
    seed += ['1', '3', '7', '9'][Math.floor(Math.random() * 4)];
    candidate = BigInt(seed);
  }

  if ((candidate & 1n) === 0n) candidate += 1n;

  let tested = 0;
  while (true) {
    if (shouldCancel && shouldCancel()) {
      throw new Error('Prime hunt cancelled.');
    }
    tested++;
    if (tested % 10 === 1) {
      const s = candidate.toString();
      onProgress?.(tested, s.length > 24 ? `${s.slice(0, 12)}…${s.slice(-8)}` : s);
    }
    if (isProbablePrime(candidate)) {
      const primeStr = candidate.toString();
      return { prime: primeStr, digits: primeStr.length, tested };
    }
    candidate += 2n;
  }
}

/** Search generated Pi digits for birthdate formats or custom digit sequence. */
export function findBirthdayInPi(
  dateIso: string,
  customDigits: string,
  depth: number,
  opts: EngineOptions = {},
): { matches: PiMatch[]; totalPiDigits: number } {
  const piFull = computePiDigits(depth, opts);
  const frac = piFull.slice(2); // Remove "3."
  const queries: Array<{ label: string; query: string }> = [];

  if (customDigits.trim().length > 0) {
    const clean = customDigits.replace(/\D/g, '');
    if (clean.length > 0) {
      queries.push({ label: 'Custom Sequence', query: clean });
    }
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    const [yyyy, mm, dd] = dateIso.split('-');
    const yy = yyyy.slice(-2);
    const seen = new Set<string>();
    const candidates = [
      { label: 'DDMMYYYY', query: `${dd}${mm}${yyyy}` },
      { label: 'MMDDYYYY', query: `${mm}${dd}${yyyy}` },
      { label: 'YYYYMMDD', query: `${yyyy}${mm}${dd}` },
      { label: 'DDMMYY', query: `${dd}${mm}${yy}` },
      { label: 'MMDDYY', query: `${mm}${dd}${yy}` },
      { label: 'DDMM', query: `${dd}${mm}` },
      { label: 'MMDD', query: `${mm}${dd}` },
    ];
    for (const c of candidates) {
      if (!seen.has(c.query)) {
        seen.add(c.query);
        queries.push(c);
      }
    }
  }

  const matches: PiMatch[] = [];
  for (const q of queries) {
    const idx = frac.indexOf(q.query);
    if (idx !== -1) {
      matches.push({
        label: q.label,
        query: q.query,
        position: idx + 1,
        snippetBefore: frac.slice(Math.max(0, idx - 14), idx),
        snippetAfter: frac.slice(idx + q.query.length, idx + q.query.length + 14),
      });
    }
  }

  return { matches, totalPiDigits: frac.length };
}

/** Approximate log10(n!) using Stirling's series — exact to ~12 digits even for huge n. */
function log10Factorial(n: number): number {
  if (n <= 1) return 0;
  const lnFact =
    n * Math.log(n) - n + 0.5 * Math.log(2 * Math.PI * n) + 1 / (12 * n) - 1 / (360 * n * n * n);
  return lnFact / Math.LN10;
}

/** Format a log10 exponent as a readable scientific notation string (never Infinity). */
function formatFromLog10(log10Val: number, isNegative = false): { text: string; exponent: number } {
  const exp = Math.floor(log10Val);
  const frac = log10Val - exp;
  const mantissa = Math.pow(10, frac).toFixed(12).replace(/\.?0+$/, '');
  const sign = isNegative ? '-' : '';
  return {
    text: `${sign}${mantissa} × 10^${exp.toLocaleString('en-US')}`,
    exponent: exp,
  };
}

// =========================================================================
// Recursive-descent tokenizer & evaluator supporting BigInt + Decimal hybrid
// =========================================================================

type TokenType = 'NUMBER' | 'IDENT' | 'OP' | 'LPAREN' | 'RPAREN' | 'COMMA' | 'BANG' | 'EOF';

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = input
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replaceAll('π', 'pi')
    .replaceAll('φ', 'phi')
    .replaceAll('√', 'sqrt');

  const MULTI_ARG_FNS = new Set([
    'gcd', 'lcm', 'nroot', 'logb', 'choose', 'ncr', 'perm', 'npr', 'modpow', 'pow',
  ]);
  const parenStack: Array<string | null> = [];

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      const inMultiArg = parenStack[parenStack.length - 1] !== null && parenStack.length > 0;
      while (i < s.length && (/[0-9.]/.test(s[i]) || (!inMultiArg && s[i] === ','))) {
        if (s[i] !== ',') {
          num += s[i];
        }
        i++;
      }
      // Scientific notation e.g. 1.5e20
      if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
        const next = s[i + 1];
        if (next && /[0-9+\-]/.test(next)) {
          num += s[i++];
          if (s[i] === '+' || s[i] === '-') num += s[i++];
          while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
        }
      }
      tokens.push({ type: 'NUMBER', value: num });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) ident += s[i++];
      tokens.push({ type: 'IDENT', value: ident.toLowerCase() });
      continue;
    }
    if (ch === '(') {
      const prev = tokens[tokens.length - 1];
      const fnName = prev?.type === 'IDENT' && MULTI_ARG_FNS.has(prev.value) ? prev.value : null;
      parenStack.push(fnName);
      tokens.push({ type: 'LPAREN', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      if (parenStack.length > 0) parenStack.pop();
      tokens.push({ type: 'RPAREN', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ch });
      i++;
      continue;
    }
    if (ch === '!') {
      tokens.push({ type: 'BANG', value: ch });
      i++;
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" in expression.`);
  }
  tokens.push({ type: 'EOF', value: '' });

  // Insert implicit multiplication tokens (e.g. 2pi, 2(3+4), (2+3)(4+5), 3sqrt(9))
  const KNOWN_FNS = new Set([
    'pi', 'fib', 'fact', 'factorial', 'choose', 'ncr', 'perm', 'npr', 'modpow',
    'gcd', 'lcm', 'isprime', 'sqrt', 'cbrt', 'nroot', 'abs', 'ln', 'log', 'log10',
    'log2', 'logb', 'exp', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'pow', 'floor', 'ceil',
    'round', 'trunc', 'sign',
  ]);
  const expanded: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    if (expanded.length > 0 && cur.type !== 'EOF') {
      const prev = expanded[expanded.length - 1];
      const prevIsValue =
        prev.type === 'NUMBER' ||
        prev.type === 'RPAREN' ||
        prev.type === 'BANG' ||
        (prev.type === 'IDENT' && !KNOWN_FNS.has(prev.value));
      const curStartsValue =
        cur.type === 'NUMBER' || cur.type === 'IDENT' || cur.type === 'LPAREN';
      if (prevIsValue && curStartsValue) {
        expanded.push({ type: 'OP', value: '*' });
      }
    }
    expanded.push(cur);
  }
  return expanded;
}

type EvalVal =
  | { kind: 'big'; val: bigint; method: string; note?: string }
  | { kind: 'dec'; val: Decimal; method: string; note?: string }
  | { kind: 'raw'; text: string; digits: number; exponent: number; method: string; note?: string; isExact?: boolean; isTower?: boolean };

function toDecimalSafe(v: EvalVal): Decimal {
  if (v.kind === 'dec') return v.val;
  if (v.kind === 'big') {
    const s = v.val.toString();
    if (s.length <= 2000) return new Decimal(s);
    // Scientific conversion to avoid allocating huge Decimal
    const neg = s.startsWith('-');
    const abs = neg ? s.slice(1) : s;
    const lead = abs.slice(0, 60);
    const exp = abs.length - 1;
    const mant = `${lead[0]}.${lead.slice(1)}`;
    return new Decimal(`${neg ? '-' : ''}${mant}e${exp}`);
  }
  return new Decimal(v.text);
}

function countDigitsString(str: string): { digits: number; exponent: number } {
  const s = str.trim().replace(/^-/, '');
  if (s.includes('× 10^')) {
    const expMatch = s.match(/10\^([\d,]+)/);
    const exp = expMatch ? parseInt(expMatch[1].replaceAll(',', ''), 10) : 0;
    return { digits: Math.max(1, exp + 1), exponent: exp };
  }
  if (/e[+-]?\d+$/i.test(s)) {
    const [mant, expPart] = s.split(/e/i);
    const exp = parseInt(expPart, 10);
    const sig = mant.replace('.', '').replace(/^0+/, '').length;
    return { digits: Math.max(sig, Math.abs(exp) + 1), exponent: exp };
  }
  if (s.includes('.')) {
    const [intPart, fracPart] = s.split('.');
    const cleanInt = intPart.replace(/^0+/, '') || '0';
    const intDigits = cleanInt === '0' ? 0 : cleanInt.length;
    const total = intDigits + fracPart.length;
    return {
      digits: Math.max(1, total),
      exponent: cleanInt === '0' ? -Math.max(0, fracPart.search(/[1-9]/)) : cleanInt.length - 1,
    };
  }
  const clean = s.replace(/^0+/, '') || '0';
  return { digits: clean.length, exponent: clean.length - 1 };
}

function estimateBigIntDigits(base: bigint, exp: bigint): number {
  if (base === 0n) return 1;
  const abs = base < 0n ? -base : base;
  if (abs === 1n) return 1;
  const s = abs.toString();
  const lead = Number(`${s.slice(0, 15)}`);
  const log10Base = Math.log10(lead) + (s.length - Math.min(15, s.length));
  return Math.ceil(Number(exp) * log10Base) + 1;
}

function makePowerResult(base: EvalVal, exp: EvalVal, opts: EngineOptions): EvalVal {
  checkCancel(opts);
  // Both exact BigInts
  if (base.kind === 'big' && exp.kind === 'big') {
    if (exp.val >= 0n) {
      if (base.val === 0n) return { kind: 'big', val: exp.val === 0n ? 1n : 0n, method: 'BigInt Exact' };
      if (base.val === 1n) return { kind: 'big', val: 1n, method: 'BigInt Exact' };
      if (base.val === -1n) return { kind: 'big', val: exp.val % 2n === 0n ? 1n : -1n, method: 'BigInt Exact' };

      const estDigits = estimateBigIntDigits(base.val, exp.val);
      if (estDigits <= BIG_INT_HARD_MAX_EXACT_DIGITS) {
        if (estDigits > 50_000) {
          opts.onProgress?.(
            `Computing exact ${estDigits.toLocaleString()}-digit power via binary exponentiation...`,
            45,
          );
        }
        return {
          kind: 'big',
          val: base.val ** exp.val,
          method: 'Native BigInt Binary Exponentiation',
        };
      }
      // Beyond RAM exact expansion: return exact scientific tower — NEVER Infinity!
      const s = (base.val < 0n ? -base.val : base.val).toString();
      const lead = Number(s.slice(0, 15));
      const log10Base = Math.log10(lead) + (s.length - Math.min(15, s.length));
      const totalLog10 = Number(exp.val) * log10Base;
      const isNeg = base.val < 0n && exp.val % 2n === 1n;
      const formatted = formatFromLog10(totalLog10, isNeg);
      return {
        kind: 'raw',
        text: formatted.text,
        digits: formatted.exponent + 1,
        exponent: formatted.exponent,
        method: 'Arbitrary-Precision Log Tower',
        isExact: false,
        isTower: true,
        note: `Exact integer would span ${(formatted.exponent + 1).toLocaleString()} digits — shown in zero-Infinity scientific form.`,
      };
    }
  }

  // Fallback to Decimal.js
  const bDec = toDecimalSafe(base);
  const eDec = toDecimalSafe(exp);
  if (bDec.isZero()) {
    return { kind: 'dec', val: eDec.isZero() ? new Decimal(1) : new Decimal(0), method: 'Decimal.js' };
  }
  const absExp = eDec.abs();
  if (absExp.gt(100_000)) {
    const log10Base = bDec.abs().log(10);
    const totalLog10 = eDec.mul(log10Base);
    if (!totalLog10.isFinite()) {
      return {
        kind: 'raw',
        text: `10^(10^${totalLog10.e})`,
        digits: Number.MAX_SAFE_INTEGER,
        exponent: totalLog10.e,
        method: 'Double-Exponential Tower',
        isExact: false,
        isTower: true,
        note: 'Magnitude exceeds standard scientific notation — rendered as a power tower.',
      };
    }
    const expNum = totalLog10.toNumber();
    const isNeg = bDec.isNegative() && eDec.isInteger() && !eDec.mod(2).isZero();
    const formatted = formatFromLog10(expNum, isNeg);
    return {
      kind: 'raw',
      text: formatted.text,
      digits: Math.max(1, Math.abs(formatted.exponent) + 1),
      exponent: formatted.exponent,
      method: 'Decimal.js Log Tower',
      isExact: false,
      isTower: true,
      note: 'Rendered in arbitrary-exponent scientific form to prevent Infinity.',
    };
  }
  return {
    kind: 'dec',
    val: bDec.pow(eDec),
    method: 'Decimal.js High Precision',
  };
}

function makeFactorialResult(arg: EvalVal, isDouble: boolean, opts: EngineOptions): EvalVal {
  if (arg.kind === 'raw') {
    throw new Error('Cannot take factorial of a pre-formatted tower value.');
  }
  const dec = toDecimalSafe(arg);
  if (!dec.isInteger() || dec.isNegative()) {
    throw new Error('Factorial requires a non-negative integer.');
  }
  const n = dec.toNumber();
  if (!Number.isFinite(n) || n > 300_000) {
    const approxLog10 = Number.isFinite(n) ? log10Factorial(n) : NaN;
    if (Number.isFinite(approxLog10)) {
      const formatted = formatFromLog10(approxLog10);
      return {
        kind: 'raw',
        text: formatted.text,
        digits: formatted.exponent + 1,
        exponent: formatted.exponent,
        method: 'Stirling Arbitrary-Exponent Approximation',
        isExact: false,
        isTower: true,
        note: `Exact expansion of ${n.toLocaleString()}! exceeds browser memory limits — shown with Stirling precision.`,
      };
    }
    throw new Error('Input integer is too large for factorial approximation.');
  }
  const val = isDouble ? bigDoubleFactorial(n, opts) : bigFactorial(n, opts);
  return {
    kind: 'big',
    val,
    method: isDouble ? 'BigInt Double Factorial Tree' : 'BigInt Binary-Splitting Factorial',
  };
}

function parseAndEvaluate(expression: string, opts: EngineOptions): EvalVal {
  const angleMode = opts.angleMode ?? 'RAD';
  const precision = Math.max(20, Math.min(5000, opts.precision ?? 100));
  Decimal.set({ precision });

  const tokens = tokenize(expression);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): EvalVal {
    let left = parseTerm();
    while (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      if (left.kind === 'big' && right.kind === 'big') {
        left = {
          kind: 'big',
          val: op === '+' ? left.val + right.val : left.val - right.val,
          method: 'Native BigInt Exact',
        };
      } else {
        const l = toDecimalSafe(left);
        const r = toDecimalSafe(right);
        left = {
          kind: 'dec',
          val: op === '+' ? l.plus(r) : l.minus(r),
          method: 'Decimal.js High Precision',
        };
      }
    }
    return left;
  }

  function parseTerm(): EvalVal {
    let left = parseUnary();
    while (peek().type === 'OP' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = consume().value;
      const right = parseUnary();
      if (left.kind === 'big' && right.kind === 'big') {
        if (op === '*') {
          left = { kind: 'big', val: left.val * right.val, method: 'Native BigInt Exact' };
        } else if (op === '%') {
          if (right.val === 0n) throw new Error('Division by zero.');
          left = { kind: 'big', val: left.val % right.val, method: 'Native BigInt Exact' };
        } else {
          if (right.val === 0n) throw new Error('Division by zero.');
          if (left.val % right.val === 0n) {
            left = { kind: 'big', val: left.val / right.val, method: 'Native BigInt Exact' };
          } else {
            left = {
              kind: 'dec',
              val: toDecimalSafe(left).div(toDecimalSafe(right)),
              method: 'Decimal.js High Precision',
            };
          }
        }
      } else {
        const l = toDecimalSafe(left);
        const r = toDecimalSafe(right);
        if (r.isZero() && (op === '/' || op === '%')) throw new Error('Division by zero.');
        left = {
          kind: 'dec',
          val: op === '*' ? l.mul(r) : op === '/' ? l.div(r) : l.mod(r),
          method: 'Decimal.js High Precision',
        };
      }
    }
    return left;
  }

  function parseUnary(): EvalVal {
    if (peek().type === 'OP' && peek().value === '-') {
      consume();
      const val = parseUnary();
      if (val.kind === 'big') return { ...val, val: -val.val };
      if (val.kind === 'dec') return { ...val, val: val.val.neg() };
      return { ...val, text: val.text.startsWith('-') ? val.text.slice(1) : `-${val.text}` };
    }
    if (peek().type === 'OP' && peek().value === '+') {
      consume();
      return parseUnary();
    }
    return parsePower();
  }

  function parsePower(): EvalVal {
    const base = parsePostfix();
    if (peek().type === 'OP' && peek().value === '^') {
      consume();
      const exp = parseUnary(); // right-associative
      return makePowerResult(base, exp, opts);
    }
    return base;
  }

  function parsePostfix(): EvalVal {
    let val = parsePrimary();
    while (peek().type === 'BANG') {
      consume();
      if (peek().type === 'BANG') {
        consume();
        val = makeFactorialResult(val, true, opts);
      } else {
        val = makeFactorialResult(val, false, opts);
      }
    }
    return val;
  }

  function toRadians(d: Decimal): Decimal {
    if (angleMode === 'RAD') return d;
    return d.mul(Decimal.acos(-1)).div(180);
  }

  function parsePrimary(): EvalVal {
    const tok = peek();
    if (tok.type === 'NUMBER') {
      consume();
      if (/^\d+$/.test(tok.value)) {
        return { kind: 'big', val: BigInt(tok.value), method: 'Native BigInt Exact' };
      }
      return { kind: 'dec', val: new Decimal(tok.value), method: 'Decimal.js High Precision' };
    }

    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseExpression();
      if (peek().type !== 'RPAREN') throw new Error('Missing closing parenthesis ")".');
      consume();
      return inner;
    }

    if (tok.type === 'IDENT') {
      consume();
      const name = tok.value;

      // Constants (no parentheses)
      if (peek().type !== 'LPAREN') {
        if (name === 'pi') return { kind: 'dec', val: Decimal.acos(-1), method: 'Decimal.js Constant' };
        if (name === 'tau') return { kind: 'dec', val: Decimal.acos(-1).mul(2), method: 'Decimal.js Constant' };
        if (name === 'e') return { kind: 'dec', val: new Decimal(1).exp(), method: 'Decimal.js Constant' };
        if (name === 'phi') {
          return {
            kind: 'dec',
            val: new Decimal(1).plus(new Decimal(5).sqrt()).div(2),
            method: 'Decimal.js Constant',
          };
        }
        if (name === 'mem' || name === 'm') {
          const rawMem = opts.memValue?.trim();
          if (!rawMem) {
            throw new Error('Memory register M is empty. Store a value with MS or M+ first.');
          }
          if (/^-?\d+$/.test(rawMem)) {
            return { kind: 'big', val: BigInt(rawMem), method: 'Memory Register M (BigInt)' };
          }
          if (/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(rawMem)) {
            return { kind: 'dec', val: new Decimal(rawMem), method: 'Memory Register M (Decimal)' };
          }
          throw new Error('Stored memory value cannot be evaluated directly.');
        }
        if (name === 'ans') {
          const rawAns = opts.ansValue?.trim();
          if (!rawAns) {
            throw new Error('ANS is empty. Run a calculation first before using ANS.');
          }
          if (/^-?\d+$/.test(rawAns)) {
            return { kind: 'big', val: BigInt(rawAns), method: 'ANS Memory (BigInt)' };
          }
          if (/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(rawAns)) {
            return { kind: 'dec', val: new Decimal(rawAns), method: 'ANS Memory (Decimal)' };
          }
          throw new Error('Previous ANS is in scientific tower form and cannot be re-evaluated directly.');
        }
        throw new Error(`Unknown identifier "${name}".`);
      }

      // Function call
      consume(); // '('
      const args: EvalVal[] = [];
      if (peek().type !== 'RPAREN') {
        args.push(parseExpression());
        while (peek().type === 'COMMA') {
          consume();
          args.push(parseExpression());
        }
      }
      if (peek().type !== 'RPAREN') throw new Error(`Missing ")" after ${name}(...).`);
      consume();

      switch (name) {
        case 'pi': {
          const digits = args.length > 0 ? Number(toDecimalSafe(args[0]).toFixed(0)) : precision;
          const piStr = computePiDigits(digits, opts);
          const counted = countDigitsString(piStr);
          return {
            kind: 'raw',
            text: piStr,
            digits: counted.digits,
            exponent: 0,
            method: 'Chudnovsky Binary-Splitting BigInt',
            isExact: true,
          };
        }
        case 'fib': {
          if (args.length !== 1) throw new Error('fib(n) expects 1 integer argument.');
          const n = Number(toDecimalSafe(args[0]).toFixed(0));
          return {
            kind: 'big',
            val: bigFibonacci(n, opts),
            method: 'Fast-Doubling BigInt Fibonacci',
          };
        }
        case 'fact':
        case 'factorial': {
          if (args.length !== 1) throw new Error('fact(n) expects 1 integer argument.');
          return makeFactorialResult(args[0], false, opts);
        }
        case 'choose':
        case 'ncr': {
          if (args.length !== 2) throw new Error('choose(n, k) expects 2 arguments.');
          const n = Number(toDecimalSafe(args[0]).toFixed(0));
          const k = Number(toDecimalSafe(args[1]).toFixed(0));
          return {
            kind: 'big',
            val: bigChoose(n, k, opts),
            method: 'Exact BigInt Binomial Tree',
          };
        }
        case 'perm':
        case 'npr': {
          if (args.length !== 2) throw new Error('perm(n, k) expects 2 arguments.');
          const n = Number(toDecimalSafe(args[0]).toFixed(0));
          const k = Number(toDecimalSafe(args[1]).toFixed(0));
          return {
            kind: 'big',
            val: bigPerm(n, k, opts),
            method: 'Exact BigInt Permutation Tree',
          };
        }
        case 'modpow': {
          if (args.length !== 3) throw new Error('modpow(a, b, m) expects 3 integer arguments.');
          if (args[0].kind !== 'big' || args[1].kind !== 'big' || args[2].kind !== 'big') {
            throw new Error('modpow requires exact integer arguments.');
          }
          return {
            kind: 'big',
            val: modPow(args[0].val, args[1].val, args[2].val),
            method: 'BigInt Modular Exponentiation',
          };
        }
        case 'sqrt': {
          if (args.length !== 1) throw new Error('sqrt(x) expects 1 argument.');
          const d = toDecimalSafe(args[0]);
          if (d.isNegative()) throw new Error('Square root of negative number is not real.');
          return { kind: 'dec', val: d.sqrt(), method: 'Decimal.js High Precision' };
        }
        case 'cbrt': {
          if (args.length !== 1) throw new Error('cbrt(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).cbrt(), method: 'Decimal.js High Precision' };
        }
        case 'abs': {
          if (args.length !== 1) throw new Error('abs(x) expects 1 argument.');
          if (args[0].kind === 'big') {
            return {
              kind: 'big',
              val: args[0].val < 0n ? -args[0].val : args[0].val,
              method: 'Native BigInt Exact',
            };
          }
          return { kind: 'dec', val: toDecimalSafe(args[0]).abs(), method: 'Decimal.js High Precision' };
        }
        case 'ln': {
          if (args.length !== 1) throw new Error('ln(x) expects 1 argument.');
          const d = toDecimalSafe(args[0]);
          if (d.lte(0)) throw new Error('ln(x) requires x > 0.');
          return { kind: 'dec', val: d.ln(), method: 'Decimal.js High Precision' };
        }
        case 'log':
        case 'log10': {
          if (args.length !== 1) throw new Error('log10(x) expects 1 argument.');
          const d = toDecimalSafe(args[0]);
          if (d.lte(0)) throw new Error('log10(x) requires x > 0.');
          return { kind: 'dec', val: d.log(10), method: 'Decimal.js High Precision' };
        }
        case 'log2': {
          if (args.length !== 1) throw new Error('log2(x) expects 1 argument.');
          const d = toDecimalSafe(args[0]);
          if (d.lte(0)) throw new Error('log2(x) requires x > 0.');
          return { kind: 'dec', val: d.log(2), method: 'Decimal.js High Precision' };
        }
        case 'exp': {
          if (args.length !== 1) throw new Error('exp(x) expects 1 argument.');
          const d = toDecimalSafe(args[0]);
          if (d.abs().gt(100_000)) {
            const log10Val = d.toNumber() / Math.LN10;
            const formatted = formatFromLog10(log10Val);
            return {
              kind: 'raw',
              text: formatted.text,
              digits: Math.max(1, Math.abs(formatted.exponent) + 1),
              exponent: formatted.exponent,
              method: 'Arbitrary-Exponent Log Tower',
              isExact: false,
              isTower: true,
            };
          }
          return { kind: 'dec', val: d.exp(), method: 'Decimal.js High Precision' };
        }
        case 'gcd': {
          if (args.length !== 2) throw new Error('gcd(a, b) expects 2 integer arguments.');
          if (args[0].kind !== 'big' || args[1].kind !== 'big') {
            throw new Error('gcd(a, b) requires exact integer arguments.');
          }
          let x = args[0].val < 0n ? -args[0].val : args[0].val;
          let y = args[1].val < 0n ? -args[1].val : args[1].val;
          while (y !== 0n) {
            const t = x % y;
            x = y;
            y = t;
          }
          return { kind: 'big', val: x, method: 'Euclidean BigInt GCD (Exact)' };
        }
        case 'lcm': {
          if (args.length !== 2) throw new Error('lcm(a, b) expects 2 integer arguments.');
          if (args[0].kind !== 'big' || args[1].kind !== 'big') {
            throw new Error('lcm(a, b) requires exact integer arguments.');
          }
          const a = args[0].val < 0n ? -args[0].val : args[0].val;
          const b = args[1].val < 0n ? -args[1].val : args[1].val;
          if (a === 0n || b === 0n) return { kind: 'big', val: 0n, method: 'Exact BigInt LCM' };
          let x = a;
          let y = b;
          while (y !== 0n) {
            const t = x % y;
            x = y;
            y = t;
          }
          return { kind: 'big', val: (a / x) * b, method: 'Exact BigInt LCM' };
        }
        case 'isprime': {
          if (args.length !== 1 || args[0].kind !== 'big') {
            throw new Error('isprime(n) expects 1 exact integer argument.');
          }
          return {
            kind: 'big',
            val: isProbablePrime(args[0].val) ? 1n : 0n,
            method: 'Miller-Rabin Primality Test (1=prime, 0=composite)',
            note: isProbablePrime(args[0].val)
              ? `${args[0].val.toString()} is probable prime (12-base Miller-Rabin).`
              : `${args[0].val.toString()} is composite.`,
          };
        }
        case 'nroot': {
          if (args.length !== 2) throw new Error('nroot(x, n) expects 2 arguments.');
          const x = toDecimalSafe(args[0]);
          const n = toDecimalSafe(args[1]);
          if (n.isZero()) throw new Error('Root degree n cannot be zero.');
          if (x.isNegative()) {
            if (!n.isInteger() || n.mod(2).isZero()) {
              throw new Error('Even root of a negative number is not real.');
            }
            return {
              kind: 'dec',
              val: x.abs().pow(new Decimal(1).div(n)).neg(),
              method: 'Decimal.js High-Precision nth Root',
            };
          }
          return {
            kind: 'dec',
            val: x.pow(new Decimal(1).div(n)),
            method: 'Decimal.js High-Precision nth Root',
          };
        }
        case 'logb': {
          if (args.length !== 2) throw new Error('logb(x, base) expects 2 arguments.');
          const x = toDecimalSafe(args[0]);
          const base = toDecimalSafe(args[1]);
          if (x.lte(0) || base.lte(0) || base.eq(1)) {
            throw new Error('logb(x, base) requires x > 0, base > 0, and base ≠ 1.');
          }
          return { kind: 'dec', val: x.ln().div(base.ln()), method: 'Decimal.js High Precision' };
        }
        case 'sin': {
          if (args.length !== 1) throw new Error('sin(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (angleMode === 'DEG') {
            const norm = x.mod(360).plus(360).mod(360);
            if (norm.eq(0) || norm.eq(180)) return { kind: 'big', val: 0n, method: 'Exact Trig (DEG)' };
            if (norm.eq(90)) return { kind: 'big', val: 1n, method: 'Exact Trig (DEG)' };
            if (norm.eq(270)) return { kind: 'big', val: -1n, method: 'Exact Trig (DEG)' };
            if (norm.eq(30) || norm.eq(150)) return { kind: 'dec', val: new Decimal('0.5'), method: 'Exact Trig (DEG)' };
            if (norm.eq(210) || norm.eq(330)) return { kind: 'dec', val: new Decimal('-0.5'), method: 'Exact Trig (DEG)' };
          }
          return { kind: 'dec', val: toRadians(x).sin(), method: `Decimal.js (${angleMode})` };
        }
        case 'cos': {
          if (args.length !== 1) throw new Error('cos(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (angleMode === 'DEG') {
            const norm = x.mod(360).plus(360).mod(360);
            if (norm.eq(90) || norm.eq(270)) return { kind: 'big', val: 0n, method: 'Exact Trig (DEG)' };
            if (norm.eq(0)) return { kind: 'big', val: 1n, method: 'Exact Trig (DEG)' };
            if (norm.eq(180)) return { kind: 'big', val: -1n, method: 'Exact Trig (DEG)' };
            if (norm.eq(60) || norm.eq(300)) return { kind: 'dec', val: new Decimal('0.5'), method: 'Exact Trig (DEG)' };
            if (norm.eq(120) || norm.eq(240)) return { kind: 'dec', val: new Decimal('-0.5'), method: 'Exact Trig (DEG)' };
          }
          return { kind: 'dec', val: toRadians(x).cos(), method: `Decimal.js (${angleMode})` };
        }
        case 'tan': {
          if (args.length !== 1) throw new Error('tan(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (angleMode === 'DEG') {
            const norm = x.mod(360).plus(360).mod(360);
            if (norm.eq(90) || norm.eq(270)) {
              throw new Error(`tan(${x.toString()}°) is undefined (vertical asymptote).`);
            }
            if (norm.eq(0) || norm.eq(180)) return { kind: 'big', val: 0n, method: 'Exact Trig (DEG)' };
            if (norm.eq(45) || norm.eq(225)) return { kind: 'big', val: 1n, method: 'Exact Trig (DEG)' };
            if (norm.eq(135) || norm.eq(315)) return { kind: 'big', val: -1n, method: 'Exact Trig (DEG)' };
          }
          return { kind: 'dec', val: toRadians(x).tan(), method: `Decimal.js (${angleMode})` };
        }
        case 'asin': {
          if (args.length !== 1) throw new Error('asin(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (x.abs().gt(1)) throw new Error('asin(x) domain is [-1, 1].');
          const rad = x.asin();
          return {
            kind: 'dec',
            val: angleMode === 'DEG' ? rad.mul(180).div(Decimal.acos(-1)) : rad,
            method: `Decimal.js (${angleMode})`,
          };
        }
        case 'acos': {
          if (args.length !== 1) throw new Error('acos(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (x.abs().gt(1)) throw new Error('acos(x) domain is [-1, 1].');
          const rad = x.acos();
          return {
            kind: 'dec',
            val: angleMode === 'DEG' ? rad.mul(180).div(Decimal.acos(-1)) : rad,
            method: `Decimal.js (${angleMode})`,
          };
        }
        case 'atan': {
          if (args.length !== 1) throw new Error('atan(x) expects 1 argument.');
          const rad = toDecimalSafe(args[0]).atan();
          return {
            kind: 'dec',
            val: angleMode === 'DEG' ? rad.mul(180).div(Decimal.acos(-1)) : rad,
            method: `Decimal.js (${angleMode})`,
          };
        }
        case 'sinh': {
          if (args.length !== 1) throw new Error('sinh(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).sinh(), method: 'Decimal.js Hyperbolic' };
        }
        case 'cosh': {
          if (args.length !== 1) throw new Error('cosh(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).cosh(), method: 'Decimal.js Hyperbolic' };
        }
        case 'tanh': {
          if (args.length !== 1) throw new Error('tanh(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).tanh(), method: 'Decimal.js Hyperbolic' };
        }
        case 'asinh': {
          if (args.length !== 1) throw new Error('asinh(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).asinh(), method: 'Decimal.js Hyperbolic' };
        }
        case 'acosh': {
          if (args.length !== 1) throw new Error('acosh(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (x.lt(1)) throw new Error('acosh(x) requires x ≥ 1.');
          return { kind: 'dec', val: x.acosh(), method: 'Decimal.js Hyperbolic' };
        }
        case 'atanh': {
          if (args.length !== 1) throw new Error('atanh(x) expects 1 argument.');
          const x = toDecimalSafe(args[0]);
          if (x.abs().gte(1)) throw new Error('atanh(x) requires -1 < x < 1.');
          return { kind: 'dec', val: x.atanh(), method: 'Decimal.js Hyperbolic' };
        }
        case 'pow': {
          if (args.length !== 2) throw new Error('pow(a, b) expects 2 arguments.');
          return makePowerResult(args[0], args[1], opts);
        }
        case 'floor':
          if (args.length !== 1) throw new Error('floor(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).floor(), method: 'Decimal.js' };
        case 'ceil':
          if (args.length !== 1) throw new Error('ceil(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).ceil(), method: 'Decimal.js' };
        case 'round': {
          if (args.length < 1 || args.length > 2) throw new Error('round(x[, decimals]) expects 1 or 2 arguments.');
          const d = args.length === 2 ? Math.max(0, Math.min(100, Number(toDecimalSafe(args[1]).toFixed(0)))) : 0;
          return { kind: 'dec', val: toDecimalSafe(args[0]).toDecimalPlaces(d), method: 'Decimal.js Rounding' };
        }
        case 'trunc':
          if (args.length !== 1) throw new Error('trunc(x) expects 1 argument.');
          return { kind: 'dec', val: toDecimalSafe(args[0]).trunc(), method: 'Decimal.js' };
        case 'sign':
          if (args.length !== 1) throw new Error('sign(x) expects 1 argument.');
          return { kind: 'big', val: BigInt(toDecimalSafe(args[0]).cmp(0)), method: 'Exact Sign (-1, 0, 1)' };
        default:
          throw new Error(`Unknown function "${name}()".`);
      }
    }

    throw new Error('Incomplete or invalid expression.');
  }

  const out = parseExpression();
  if (peek().type !== 'EOF') {
    throw new Error(`Unexpected token "${peek().value}" near end of expression.`);
  }
  return out;
}

/** Public zero-timeout evaluation entry point returning full text + 5,000-digit preview. */
export function evaluateBigExpression(
  rawExpression: string,
  opts: EngineOptions = {},
): ComputedOutput {
  const expression = rawExpression.trim();
  if (!expression) {
    throw new Error('Enter a mathematical expression to calculate.');
  }
  const previewLimit = opts.previewLimit ?? 5_000;
  const started = performance.now();
  activeDeadlineMs = opts.timeoutMs && opts.timeoutMs > 0 ? started + opts.timeoutMs : 0;
  let value: EvalVal;
  try {
    value = parseAndEvaluate(expression, opts);
    checkCancel(opts);
  } finally {
    activeDeadlineMs = 0;
  }

  let fullText = '';
  let totalDigits = 0;
  let exponentEstimate = 0;
  let isExact = true;
  let isScientificTower = false;
  let method = value.method;
  let note = value.note;

  if (value.kind === 'big') {
    opts.onProgress?.('Converting exact BigInt result to decimal string...', 96);
    fullText = value.val.toString(10);
    const counted = countDigitsString(fullText);
    totalDigits = counted.digits;
    exponentEstimate = counted.exponent;
    isExact = true;
  } else if (value.kind === 'dec') {
    fullText = value.val.toString();
    const activePrecision = Math.max(20, Math.min(5000, opts.precision ?? 100));
    // Guard against Decimal returning Infinity on extreme inputs
    if (fullText === 'Infinity' || fullText === '-Infinity' || fullText === 'NaN') {
      isScientificTower = true;
      isExact = false;
      fullText = '10^(beyond Decimal.js range)';
      note = 'Zero-Infinity guard activated.';
    }
    const counted = countDigitsString(fullText);
    totalDigits = counted.digits;
    exponentEstimate = counted.exponent;
    // Decimal expansions reaching the active significant-digit cap are rounded approximations (e.g. 1/7, sqrt(2), pi).
    if (!isScientificTower && value.val.precision(false) >= activePrecision - 1) {
      isExact = false;
    }
  } else {
    fullText = value.text;
    totalDigits = value.digits;
    exponentEstimate = value.exponent;
    isExact = value.isExact ?? false;
    isScientificTower = value.isTower ?? false;
  }

  const elapsedMs = Math.max(0.1, performance.now() - started);
  const isTruncated = fullText.length > previewLimit;
  const previewStart = isTruncated ? fullText.slice(0, previewLimit) : fullText;
  const previewEnd = isTruncated ? fullText.slice(-400) : '';

  return {
    result: {
      id: `calc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      expression,
      previewStart,
      previewEnd,
      totalDigits,
      isTruncated,
      isExact,
      isScientificTower,
      exponentEstimate,
      elapsedMs,
      method,
      note,
      timestamp: Date.now(),
      hasFullText: true,
      fullTextLength: fullText.length,
      byteSize: fullText.length,
    },
    fullText,
  };
}
