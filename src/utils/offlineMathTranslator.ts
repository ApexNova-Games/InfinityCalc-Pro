import type { AISolverOutput } from '../types';

function cleanNum(s: string): string {
  return s.replaceAll(',', '').trim();
}

/** Deterministic offline natural-language translator for Guest Mode when no BYOK API key is saved. */
export function translateOfflineMath(rawPrompt: string): AISolverOutput | null {
  const prompt = rawPrompt.trim();
  if (!prompt) return null;
  const lower = prompt.toLowerCase();

  // Direct expression passthrough if user typed math notation directly
  if (/^[\d\s+\-*/^%().,!a-z]+$/i.test(prompt) && /[\d!^*/+\-]/.test(prompt) && !/[a-z]{4,}/i.test(prompt.replace(/\b(sqrt|cbrt|choose|perm|fib|log10|log2|modpow|fact|sin|cos|tan|exp|abs|pi|phi)\b/gi, ''))) {
    return {
      formula: prompt.replaceAll(',', ''),
      explanation: 'Detected a direct mathematical expression compatible with the local engine.',
      steps: [
        'Strip thousands commas and normalize operators.',
        'Evaluate with exact BigInt / Decimal.js inside the Web Worker.',
      ],
      summary: 'Ready for instant offline calculation.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 1. Bacteria / doubling word problem
  const doubling = lower.match(/doubl\w*.*?(?:for|after|over)\s+([\d,]+)/i);
  if (doubling) {
    const n = cleanNum(doubling[1]);
    return {
      formula: `2^${n}`,
      explanation: `Each interval multiplies the population by 2. After ${Number(n).toLocaleString()} intervals, a single starting unit grows to 2^${n}.`,
      steps: [
        'Identify growth factor: 2 (doubling).',
        `Identify total doubling intervals: n = ${Number(n).toLocaleString()}.`,
        `Write exponential model: 1 × 2^${n}.`,
      ],
      summary: 'Evaluated using exact binary exponentiation.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 2. Digits of Pi
  const piMatch = lower.match(/(?:first\s+)?([\d,]+)\s+digits\s+of\s+(?:pi|π)/i) || lower.match(/pi\s*\(\s*([\d,]+)\s*\)/i);
  if (piMatch) {
    const n = cleanNum(piMatch[1]);
    return {
      formula: `pi(${n})`,
      explanation: `Generates ${Number(n).toLocaleString()} exact fractional digits of π using the Chudnovsky binary-splitting algorithm.`,
      steps: [
        `Set target decimal precision to ${Number(n).toLocaleString()} digits.`,
        'Call pi(n) inside the local Web Worker.',
      ],
      summary: 'Exact Chudnovsky Pi calculation runs 100% offline.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 3. Double factorial
  const dFact = lower.match(/double\s+factorial\s+(?:of\s+)?([\d,]+)/i) || lower.match(/([\d,]+)\s*!!/);
  if (dFact) {
    const n = cleanNum(dFact[1]);
    return {
      formula: `${n}!!`,
      explanation: `Computes the double factorial ${Number(n).toLocaleString()}!! (multiplying every second integer down to 1 or 2).`,
      steps: [`Extract integer n = ${Number(n).toLocaleString()}.`, `Apply postfix operator !! for exact BigInt double factorial.`],
      summary: 'Computed with balanced product trees.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 4. Factorial
  const factMatch =
    lower.match(/factorial\s+(?:of\s+)?([\d,]+)/i) ||
    lower.match(/([\d,]+)\s+factorial/i) ||
    lower.match(/([\d,]+)\s*!/);
  if (factMatch) {
    const n = cleanNum(factMatch[1]);
    return {
      formula: `${n}!`,
      explanation: `Calculates the exact product of all integers from 1 up to ${Number(n).toLocaleString()}.`,
      steps: [
        `Extract n = ${Number(n).toLocaleString()}.`,
        `Translate factorial to ${n}! for binary-splitting BigInt multiplication.`,
      ],
      summary: 'Zero-timeout exact factorial with full digit count.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 5. Fibonacci
  const fibMatch =
    lower.match(/([\d,]+)(?:st|nd|rd|th)\s+fib(?:onacci)?/i) ||
    lower.match(/fib(?:onacci)?\s+(?:number\s+)?(?:of\s+|index\s+)?([\d,]+)/i);
  if (fibMatch) {
    const n = cleanNum(fibMatch[1]);
    return {
      formula: `fib(${n})`,
      explanation: `Finds the ${Number(n).toLocaleString()}th Fibonacci number using fast-doubling BigInt arithmetic.`,
      steps: [
        `Extract sequence index n = ${Number(n).toLocaleString()}.`,
        `Translate to fib(${n}).`,
      ],
      summary: 'Runs in logarithmic multiplications inside the Web Worker.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 6. Combinations (choose k from n / n choose k)
  const chooseFrom = lower.match(/(?:choose|pick|select)\s+([\d,]+)\s+(?:items?\s+)?(?:from|out of)\s+([\d,]+)/i);
  if (chooseFrom) {
    const k = cleanNum(chooseFrom[1]);
    const n = cleanNum(chooseFrom[2]);
    return {
      formula: `choose(${n},${k})`,
      explanation: `Computes the binomial coefficient C(${Number(n).toLocaleString()}, ${Number(k).toLocaleString()}) = ${n}! / (${k}! · (${n}−${k})!).`,
      steps: [
        `Total pool n = ${Number(n).toLocaleString()}.`,
        `Selection size k = ${Number(k).toLocaleString()}.`,
        `Express as choose(${n},${k}).`,
      ],
      summary: 'Order does not matter — uses exact BigInt cancellation.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const nChooseK = lower.match(/([\d,]+)\s+choose\s+([\d,]+)/i);
  if (nChooseK) {
    const n = cleanNum(nChooseK[1]);
    const k = cleanNum(nChooseK[2]);
    return {
      formula: `choose(${n},${k})`,
      explanation: `Computes exact binomial coefficient C(${Number(n).toLocaleString()}, ${Number(k).toLocaleString()}).`,
      steps: [`Map n = ${n}, k = ${k} to choose(${n},${k}).`],
      summary: 'Exact integer combination count.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 7. Permutations
  const permMatch = lower.match(/perm(?:utations?)?\s+(?:of\s+)?([\d,]+)\s+(?:choose|pick|take|taken|,)\s+([\d,]+)/i);
  if (permMatch) {
    const n = cleanNum(permMatch[1]);
    const k = cleanNum(permMatch[2]);
    return {
      formula: `perm(${n},${k})`,
      explanation: `Computes ordered arrangements P(${Number(n).toLocaleString()}, ${Number(k).toLocaleString()}).`,
      steps: [`Map n = ${n}, k = ${k} to perm(${n},${k}).`],
      summary: 'Order matters — exact BigInt permutation product.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 8. Powers ("a raised to the power of b", "a to the b", "a ^ b")
  const powMatch = lower.match(/(-?[\d.,]+)\s*(?:raised\s+to\s+(?:the\s+)?(?:power\s+of\s+)?|to\s+the\s+(?:power\s+of\s+)?|\^)\s*(-?[\d.,]+)/i);
  if (powMatch) {
    const a = cleanNum(powMatch[1]);
    const b = cleanNum(powMatch[2]);
    return {
      formula: `${a}^${b}`,
      explanation: `Raises ${a} to the exponent ${b}. Uses exact BigInt exponentiation or arbitrary-exponent scientific form so it never outputs Infinity.`,
      steps: [`Base = ${a}`, `Exponent = ${b}`, `Translate to ${a}^${b}.`],
      summary: 'Exact digits or zero-Infinity scientific tower.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 9. Square / Cube
  const sqMatch = lower.match(/square\s+(?!root)of\s+(-?[\d.,]+)/i);
  if (sqMatch) {
    const x = cleanNum(sqMatch[1]);
    return {
      formula: `(${x})^2`,
      explanation: `Multiplies ${x} by itself.`,
      steps: [`Write as (${x})^2.`],
      summary: 'Exact squaring.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const cubeMatch = lower.match(/cube\s+(?!root)of\s+(-?[\d.,]+)/i);
  if (cubeMatch) {
    const x = cleanNum(cubeMatch[1]);
    return {
      formula: `(${x})^3`,
      explanation: `Raises ${x} to the third power.`,
      steps: [`Write as (${x})^3.`],
      summary: 'Exact cubing.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 10. Roots & Logs
  const sqrtMatch = lower.match(/square\s+root\s+of\s+([\d.,]+)/i);
  if (sqrtMatch) {
    const x = cleanNum(sqrtMatch[1]);
    return {
      formula: `sqrt(${x})`,
      explanation: `High-precision Decimal.js square root of ${x}.`,
      steps: [`Extract radicand ${x}.`, `Call sqrt(${x}) at your active decimal precision.`],
      summary: 'Uses configurable Decimal.js precision (50–1,000 digits).',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const cbrtMatch = lower.match(/cube\s+root\s+of\s+(-?[\d.,]+)/i);
  if (cbrtMatch) {
    const x = cleanNum(cbrtMatch[1]);
    return {
      formula: `cbrt(${x})`,
      explanation: `High-precision cube root of ${x}.`,
      steps: [`Call cbrt(${x}).`],
      summary: 'Uses configurable Decimal.js precision.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const log10Match = lower.match(/(?:log\s*(?:base\s*)?10|common\s+log)\s+(?:of\s+)?([\d.,]+)/i);
  if (log10Match) {
    const x = cleanNum(log10Match[1]);
    return {
      formula: `log10(${x})`,
      explanation: `Computes base-10 logarithm of ${x}.`,
      steps: [`Call log10(${x}).`],
      summary: 'High-precision logarithm.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const lnMatch = lower.match(/(?:natural\s+log|ln)\s+(?:of\s+)?([\d.,]+)/i);
  if (lnMatch) {
    const x = cleanNum(lnMatch[1]);
    return {
      formula: `ln(${x})`,
      explanation: `Computes natural logarithm (base e) of ${x}.`,
      steps: [`Call ln(${x}).`],
      summary: 'High-precision logarithm.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  // 11. Percentage / basic phrasing
  const pctMatch = lower.match(/([\d.,]+)\s*%\s*of\s*([\d.,]+)/i);
  if (pctMatch) {
    const p = cleanNum(pctMatch[1]);
    const v = cleanNum(pctMatch[2]);
    return {
      formula: `(${p}/100)*${v}`,
      explanation: `Computes ${p}% of ${v}.`,
      steps: [`Convert ${p}% to ${p}/100.`, `Multiply by ${v}.`],
      summary: 'Exact decimal percentage.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const sumMatch = lower.match(/sum\s+of\s+(-?[\d.,]+)\s+and\s+(-?[\d.,]+)/i);
  if (sumMatch) {
    return {
      formula: `${cleanNum(sumMatch[1])}+${cleanNum(sumMatch[2])}`,
      explanation: 'Adds the two numbers with exact precision.',
      steps: ['Parse both operands and apply + operator.'],
      summary: 'Exact BigInt / Decimal.js addition.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }
  const prodMatch = lower.match(/product\s+of\s+(-?[\d.,]+)\s+and\s+(-?[\d.,]+)/i);
  if (prodMatch) {
    return {
      formula: `${cleanNum(prodMatch[1])}*${cleanNum(prodMatch[2])}`,
      explanation: 'Multiplies the two numbers with exact precision.',
      steps: ['Parse both operands and apply * operator.'],
      summary: 'Exact BigInt / Decimal.js multiplication.',
      provider: 'Offline Guest Parser',
      model: 'Built-in Rules',
    };
  }

  return null;
}
