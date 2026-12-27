/**
 * InfinityCalc Pro — Advanced Deterministic Mathematics Engine
 *
 * Implements verified, zero-eval implementations of:
 * - Exact arbitrary-precision Rational (fraction) arithmetic using BigInt
 * - Complex number arithmetic (rectangular & polar forms)
 * - Matrices & linear algebra (add, sub, mul, transpose, trace, det, inverse, rank, 2x2 eigenvalues)
 * - Vector operations (dot, cross, magnitude, angle)
 * - Equation solvers (linear, quadratic, polynomial via Durand-Kerner, 2x2 & 3x3 systems, linear inequality)
 * - Calculus & series (symbolic polynomial derivative, numerical derivative, adaptive Simpson's integral, Σ & Π)
 * - Statistics & probability (descriptive stats, quartiles, linear regression, normal/binomial PDF & CDF)
 * - Bidirectional unit conversions across 10 physical categories
 */

import { bigChoose } from './engine';

// =========================================================================
// 1. EXACT RATIONAL (FRACTION) ARITHMETIC — BigInt
// =========================================================================

export interface Rational {
  num: bigint;
  den: bigint; // always > 0n
}

export function bigGcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function bigLcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  const g = bigGcd(a, b);
  const absA = a < 0n ? -a : a;
  const absB = b < 0n ? -b : b;
  return (absA / g) * absB;
}

export function makeRational(num: bigint, den: bigint = 1n): Rational {
  if (den === 0n) throw new Error('Division by zero in fraction.');
  if (num === 0n) return { num: 0n, den: 1n };
  const sign = den < 0n ? -1n : 1n;
  const n = num * sign;
  const d = den * sign;
  const g = bigGcd(n, d);
  return { num: n / g, den: d / g };
}

export function parseRational(raw: string): Rational {
  const s = raw.trim().replaceAll(',', '');
  if (!s) throw new Error('Enter a fraction or decimal (e.g., 3/4, 2 1/2, or 0.125).');
  // Mixed fraction e.g. "2 1/3" or "-1 3/4"
  const mixed = s.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const whole = BigInt(mixed[1]);
    const n = BigInt(mixed[2]);
    const d = BigInt(mixed[3]);
    if (d === 0n) throw new Error('Fraction denominator cannot be zero.');
    const sign = whole < 0n || mixed[1].startsWith('-') ? -1n : 1n;
    const absWhole = whole < 0n ? -whole : whole;
    return makeRational(sign * (absWhole * d + n), d);
  }
  // Simple fraction a/b
  const frac = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (frac) {
    return makeRational(BigInt(frac[1]), BigInt(frac[2]));
  }
  // Exact decimal
  const dec = s.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (dec) {
    const sign = dec[1] === '-' ? -1n : 1n;
    const intPart = dec[2];
    const fracPart = dec[3] || '';
    const den = 10n ** BigInt(fracPart.length);
    const num = BigInt(intPart + fracPart) * sign;
    return makeRational(num, den);
  }
  throw new Error(`Could not parse fraction "${raw}". Use formats like 3/4, 2 1/2, or 0.625.`);
}

export const rationalAdd = (a: Rational, b: Rational): Rational =>
  makeRational(a.num * b.den + b.num * a.den, a.den * b.den);

export const rationalSub = (a: Rational, b: Rational): Rational =>
  makeRational(a.num * b.den - b.num * a.den, a.den * b.den);

export const rationalMul = (a: Rational, b: Rational): Rational =>
  makeRational(a.num * b.num, a.den * b.den);

export const rationalDiv = (a: Rational, b: Rational): Rational => {
  if (b.num === 0n) throw new Error('Cannot divide by zero fraction.');
  return makeRational(a.num * b.den, a.den * b.num);
};

export function formatRational(r: Rational): string {
  const s = makeRational(r.num, r.den);
  return s.den === 1n ? s.num.toString() : `${s.num}/${s.den}`;
}

export function rationalToMixed(r: Rational): string {
  const s = makeRational(r.num, r.den);
  if (s.den === 1n) return s.num.toString();
  const abs = s.num < 0n ? -s.num : s.num;
  if (abs < s.den) return `${s.num}/${s.den}`;
  const whole = abs / s.den;
  const rem = abs % s.den;
  const sign = s.num < 0n ? '-' : '';
  return rem === 0n ? `${sign}${whole}` : `${sign}${whole} ${rem}/${s.den}`;
}

export function rationalToDecimal(r: Rational, places = 20): string {
  const s = makeRational(r.num, r.den);
  const neg = s.num < 0n;
  const absN = neg ? -s.num : s.num;
  const intPart = absN / s.den;
  let rem = absN % s.den;
  if (rem === 0n) return `${neg ? '-' : ''}${intPart}`;
  let frac = '';
  for (let i = 0; i < Math.max(1, Math.min(120, places)) && rem !== 0n; i++) {
    rem *= 10n;
    frac += (rem / s.den).toString();
    rem %= s.den;
  }
  return `${neg ? '-' : ''}${intPart}.${frac}`;
}

// =========================================================================
// 2. COMPLEX NUMBER ARITHMETIC
// =========================================================================

export interface Complex {
  re: number;
  im: number;
}

export const complexAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
export const complexSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
export const complexMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const complexDiv = (a: Complex, b: Complex): Complex => {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) throw new Error('Division by zero complex number.');
  return { re: (a.re * b.re + a.im * b.im) / denom, im: (a.im * b.re - a.re * b.im) / denom };
};
export const complexAbs = (z: Complex): number => Math.hypot(z.re, z.im);
export const complexArg = (z: Complex): number => Math.atan2(z.im, z.re);
export const complexConj = (z: Complex): Complex => ({ re: z.re, im: z.im === 0 ? 0 : -z.im });
export const complexPowReal = (z: Complex, p: number): Complex => {
  const r = complexAbs(z);
  if (r === 0) return { re: p === 0 ? 1 : 0, im: 0 };
  const theta = complexArg(z);
  const rp = Math.pow(r, p);
  return { re: rp * Math.cos(theta * p), im: rp * Math.sin(theta * p) };
};
export const complexSqrt = (z: Complex): Complex => complexPowReal(z, 0.5);

export function parseComplex(raw: string): Complex {
  const s = raw.replace(/\s+/g, '').replaceAll('−', '-');
  if (!s) throw new Error('Enter a complex number (e.g., 3+4i, -2i, 5).');
  if (s === 'i' || s === '+i') return { re: 0, im: 1 };
  if (s === '-i') return { re: 0, im: -1 };
  // Pure imaginary e.g. 4i or -3.5i
  const pureIm = s.match(/^([+-]?\d*(?:\.\d+)?)i$/i);
  if (pureIm) {
    const coef = pureIm[1] === '' || pureIm[1] === '+' ? 1 : pureIm[1] === '-' ? -1 : Number(pureIm[1]);
    return { re: 0, im: coef };
  }
  // Pure real
  if (/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s)) {
    return { re: Number(s), im: 0 };
  }
  // Full a+bi or a-bi
  const full = s.match(/^([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)([+-]\d*(?:\.\d+)?(?:e[+-]?\d+)?)i$/i);
  if (full) {
    const re = Number(full[1]);
    const rawIm = full[2];
    const im = rawIm === '+' ? 1 : rawIm === '-' ? -1 : Number(rawIm);
    return { re, im };
  }
  throw new Error(`Could not parse complex number "${raw}". Use format like 3+4i or -2-5i.`);
}

export function formatComplex(z: Complex, digits = 8): string {
  const clean = (v: number) => {
    const rounded = Math.abs(v) < 1e-12 ? 0 : Number(v.toPrecision(digits));
    return Object.is(rounded, -0) ? 0 : rounded;
  };
  const re = clean(z.re);
  const im = clean(z.im);
  if (im === 0) return String(re);
  if (re === 0) return im === 1 ? 'i' : im === -1 ? '-i' : `${im}i`;
  const sign = im >= 0 ? ' + ' : ' - ';
  const absIm = Math.abs(im);
  return `${re}${sign}${absIm === 1 ? '' : absIm}i`;
}

// =========================================================================
// 3. MATRICES & VECTORS
// =========================================================================

export type Matrix = number[][];

export function parseMatrix(raw: string): Matrix {
  const rows = raw
    .trim()
    .split(/[\n;]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (rows.length === 0) throw new Error('Enter matrix rows separated by new lines or semicolons.');
  const mat = rows.map((row) =>
    row
      .split(/[\s,]+/)
      .filter(Boolean)
      .map((cell) => {
        const n = Number(cell);
        if (!Number.isFinite(n)) throw new Error(`Invalid matrix entry "${cell}".`);
        return n;
      }),
  );
  const cols = mat[0].length;
  if (cols === 0) throw new Error('Matrix rows cannot be empty.');
  if (mat.some((r) => r.length !== cols)) {
    throw new Error('All matrix rows must have the same number of columns.');
  }
  if (mat.length > 10 || cols > 10) {
    throw new Error('Matrix dimensions are capped at 10×10 for responsive browser editing.');
  }
  return mat;
}

export function formatMatrix(m: Matrix, digits = 6): string {
  return m
    .map((row) =>
      row
        .map((v) => {
          const clean = Math.abs(v) < 1e-12 ? 0 : Number(v.toPrecision(digits));
          return String(Object.is(clean, -0) ? 0 : clean);
        })
        .join('\t'),
    )
    .join('\n');
}

export function matrixAdd(a: Matrix, b: Matrix): Matrix {
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error('Matrices must have identical dimensions for addition.');
  }
  return a.map((row, i) => row.map((v, j) => v + b[i][j]));
}

export function matrixSub(a: Matrix, b: Matrix): Matrix {
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error('Matrices must have identical dimensions for subtraction.');
  }
  return a.map((row, i) => row.map((v, j) => v - b[i][j]));
}

export function matrixMul(a: Matrix, b: Matrix): Matrix {
  if (a[0].length !== b.length) {
    throw new Error(`Dimension mismatch: ${a.length}×${a[0].length} cannot multiply ${b.length}×${b[0].length}.`);
  }
  const out: Matrix = Array.from({ length: a.length }, () => Array(b[0].length).fill(0));
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < b.length; k++) {
      for (let j = 0; j < b[0].length; j++) {
        out[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return out;
}

export function matrixTranspose(a: Matrix): Matrix {
  return a[0].map((_, j) => a.map((row) => row[j]));
}

export function matrixTrace(a: Matrix): number {
  if (a.length !== a[0].length) throw new Error('Trace requires a square matrix.');
  return a.reduce((acc, row, i) => acc + row[i], 0);
}

/** Determinant using Gaussian elimination with partial pivoting. */
export function matrixDeterminant(a: Matrix): number {
  const n = a.length;
  if (n !== a[0].length) throw new Error('Determinant requires a square matrix.');
  const m = a.map((r) => [...r]);
  let det = 1;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    }
    if (Math.abs(m[pivot][col]) < 1e-14) return 0;
    if (pivot !== col) {
      [m[col], m[pivot]] = [m[pivot], m[col]];
      det = -det;
    }
    det *= m[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = m[row][col] / m[col][col];
      for (let j = col + 1; j < n; j++) {
        m[row][j] -= factor * m[col][j];
      }
    }
  }
  return det;
}

/** Matrix inverse via Gauss-Jordan elimination with partial pivoting. */
export function matrixInverse(a: Matrix): Matrix {
  const n = a.length;
  if (n !== a[0].length) throw new Error('Inverse requires a square matrix.');
  const aug = a.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[pivot][col])) pivot = row;
    }
    if (Math.abs(aug[pivot][col]) < 1e-12) {
      throw new Error('Matrix is singular (determinant is 0) and has no inverse.');
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const diag = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= diag;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = aug[row][col];
      for (let j = 0; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j];
    }
  }
  return aug.map((row) => row.slice(n));
}

export function matrixRank(a: Matrix): number {
  const m = a.map((r) => [...r]);
  const rows = m.length;
  const cols = m[0].length;
  let rank = 0;
  for (let col = 0; col < cols && rank < rows; col++) {
    let pivot = rank;
    for (let r = rank + 1; r < rows; r++) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    }
    if (Math.abs(m[pivot][col]) < 1e-12) continue;
    [m[rank], m[pivot]] = [m[pivot], m[rank]];
    const div = m[rank][col];
    for (let j = col; j < cols; j++) m[rank][j] /= div;
    for (let r = 0; r < rows; r++) {
      if (r === rank) continue;
      const factor = m[r][col];
      for (let j = col; j < cols; j++) m[r][j] -= factor * m[rank][j];
    }
    rank++;
  }
  return rank;
}

export function eigenvalues2x2(m: Matrix): Complex[] {
  if (m.length !== 2 || m[0].length !== 2) {
    throw new Error('Analytical eigenvalues are supported for 2×2 matrices.');
  }
  const trace = m[0][0] + m[1][1];
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const disc = trace * trace - 4 * det;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    return [
      { re: (trace + s) / 2, im: 0 },
      { re: (trace - s) / 2, im: 0 },
    ];
  }
  const s = Math.sqrt(-disc);
  return [
    { re: trace / 2, im: s / 2 },
    { re: trace / 2, im: -s / 2 },
  ];
}

export function parseVector(raw: string): number[] {
  const nums = raw
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((x) => {
      const n = Number(x);
      if (!Number.isFinite(n)) throw new Error(`Invalid vector component "${x}".`);
      return n;
    });
  if (nums.length === 0) throw new Error('Enter vector components separated by commas or spaces.');
  return nums;
}

export function vectorOps(a: number[], b: number[]) {
  if (a.length !== b.length) throw new Error('Vectors must have the same dimension.');
  const dot = a.reduce((s, v, i) => s + v * b[i], 0);
  const magA = Math.hypot(...a);
  const magB = Math.hypot(...b);
  const angleDeg =
    magA > 0 && magB > 0
      ? (Math.acos(Math.max(-1, Math.min(1, dot / (magA * magB)))) * 180) / Math.PI
      : 0;
  const cross =
    a.length === 3
      ? [
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ]
      : null;
  return { dot, magA, magB, angleDeg, cross };
}

// =========================================================================
// 4. EQUATION SOLVERS, POLYNOMIALS & CALCULUS
// =========================================================================

export interface EquationSolution {
  kind: 'exact' | 'numerical';
  summary: string;
  roots: string[];
  steps: string[];
}

export function solveLinear(a: number, b: number, c: number): EquationSolution {
  if (Math.abs(a) < 1e-15) {
    if (Math.abs(b - c) < 1e-15) {
      return { kind: 'exact', summary: 'Infinite solutions (identity)', roots: ['All real numbers ℝ'], steps: [`${b} = ${c} is always true.`] };
    }
    return { kind: 'exact', summary: 'No solution', roots: ['∅'], steps: [`0x + ${b} = ${c} has no solution.`] };
  }
  const x = (c - b) / a;
  return {
    kind: 'exact',
    summary: `x = ${Number(x.toPrecision(12))}`,
    roots: [String(Number(x.toPrecision(12)))],
    steps: [
      `Start with ${a}x + (${b}) = ${c}`,
      `Subtract ${b}: ${a}x = ${Number((c - b).toPrecision(12))}`,
      `Divide by ${a}: x = ${Number(x.toPrecision(12))}`,
    ],
  };
}

export function solveQuadratic(a: number, b: number, c: number): EquationSolution {
  if (Math.abs(a) < 1e-15) {
    return solveLinear(b, c, 0);
  }
  const disc = b * b - 4 * a * c;
  const steps = [
    `Equation: ${a}x² + (${b})x + (${c}) = 0`,
    `Discriminant Δ = b² − 4ac = (${b})² − 4(${a})(${c}) = ${Number(disc.toPrecision(12))}`,
  ];
  if (disc > 0) {
    const s = Math.sqrt(disc);
    const x1 = (-b + s) / (2 * a);
    const x2 = (-b - s) / (2 * a);
    steps.push(`Two distinct real roots: x = (−b ± √Δ) / (2a)`);
    return {
      kind: 'exact',
      summary: `x₁ = ${Number(x1.toPrecision(10))}, x₂ = ${Number(x2.toPrecision(10))}`,
      roots: [String(Number(x1.toPrecision(12))), String(Number(x2.toPrecision(12)))],
      steps,
    };
  }
  if (disc === 0) {
    const x = -b / (2 * a);
    steps.push('Repeated real root (Δ = 0)');
    return {
      kind: 'exact',
      summary: `x = ${Number(x.toPrecision(12))} (double root)`,
      roots: [String(Number(x.toPrecision(12)))],
      steps,
    };
  }
  const re = -b / (2 * a);
  const im = Math.sqrt(-disc) / (2 * a);
  const r1 = formatComplex({ re, im }, 10);
  const r2 = formatComplex({ re, im: -im }, 10);
  steps.push('Complex conjugate roots (Δ < 0)');
  return {
    kind: 'exact',
    summary: `x₁ = ${r1}, x₂ = ${r2}`,
    roots: [r1, r2],
    steps,
  };
}

/**
 * Numerical polynomial root finder using Durand-Kerner method.
 * coeffs are ordered from highest degree to constant term: [a_n, ..., a_1, a_0].
 */
export function solvePolynomialRoots(coeffs: number[]): EquationSolution {
  let start = 0;
  while (start < coeffs.length && Math.abs(coeffs[start]) < 1e-15) start++;
  const p = coeffs.slice(start);
  const deg = p.length - 1;
  if (deg <= 0) throw new Error('Polynomial must have degree ≥ 1.');
  if (deg === 1) return solveLinear(p[0], p[1], 0);
  if (deg === 2) return solveQuadratic(p[0], p[1], p[2]);
  if (deg > 12) throw new Error('Polynomial solver supports up to degree 12.');

  // Normalize to monic
  const lead = p[0];
  const monic = p.map((c) => c / lead);

  const evalPoly = (z: Complex): Complex => {
    let acc: Complex = { re: monic[0], im: 0 };
    for (let i = 1; i < monic.length; i++) {
      acc = complexAdd(complexMul(acc, z), { re: monic[i], im: 0 });
    }
    return acc;
  };

  // Seed points around a circle
  const maxCoef = Math.max(...monic.slice(1).map(Math.abs), 1);
  const radius = 1 + maxCoef;
  const roots: Complex[] = Array.from({ length: deg }, (_, k) => {
    const angle = (2 * Math.PI * k) / deg + 0.12345;
    return { re: radius * Math.cos(angle), im: radius * Math.sin(angle) };
  });

  for (let iter = 0; iter < 500; iter++) {
    let maxDelta = 0;
    for (let i = 0; i < deg; i++) {
      let denom: Complex = { re: 1, im: 0 };
      for (let j = 0; j < deg; j++) {
        if (i === j) continue;
        denom = complexMul(denom, complexSub(roots[i], roots[j]));
      }
      if (complexAbs(denom) < 1e-24) continue;
      const step = complexDiv(evalPoly(roots[i]), denom);
      roots[i] = complexSub(roots[i], step);
      maxDelta = Math.max(maxDelta, complexAbs(step));
    }
    if (maxDelta < 1e-11) break;
  }

  const formatted = roots.map((r) => formatComplex(r, 8));
  return {
    kind: 'numerical',
    summary: `Found ${deg} complex/real roots (Durand-Kerner)`,
    roots: formatted,
    steps: [
      `Degree-${deg} monic polynomial normalized from leading coefficient ${lead}.`,
      'Applied Durand-Kerner simultaneous iteration (up to 500 iterations, tolerance 1e-11).',
      'Check each root by substitution — numerical roots may have tiny rounding residuals.',
    ],
  };
}

/** Solve linear system Ax = b via Gaussian elimination with partial pivoting. */
export function solveLinearSystem(A: Matrix, b: number[]): EquationSolution {
  const n = A.length;
  if (n === 0 || A[0].length !== n || b.length !== n) {
    throw new Error('System requires an n×n coefficient matrix and length-n constant vector.');
  }
  const aug = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    if (Math.abs(aug[pivot][col]) < 1e-12) {
      throw new Error('System is singular (either no solution or infinitely many solutions).');
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    for (let r = col + 1; r < n; r++) {
      const f = aug[r][col] / aug[col][col];
      for (let j = col; j <= n; j++) aug[r][j] -= f * aug[col][j];
    }
  }
  const x = Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = aug[i][n];
    for (let j = i + 1; j < n; j++) sum -= aug[i][j] * x[j];
    x[i] = sum / aug[i][i];
  }
  const labels = x.map((v, i) => `x${i + 1} = ${Number(v.toPrecision(10))}`);
  return {
    kind: 'exact',
    summary: labels.join(', '),
    roots: labels,
    steps: [
      `Built ${n}×${n + 1} augmented matrix [A | b].`,
      'Applied forward Gaussian elimination with partial pivoting.',
      'Solved via back-substitution.',
    ],
  };
}

/** Solve linear inequality ax + b (op) c. */
export function solveLinearInequality(
  a: number,
  b: number,
  op: '<' | '<=' | '>' | '>=',
  c: number,
): EquationSolution {
  if (Math.abs(a) < 1e-15) {
    const holds =
      op === '<' ? b < c : op === '<=' ? b <= c : op === '>' ? b > c : b >= c;
    return {
      kind: 'exact',
      summary: holds ? 'Always true (ℝ)' : 'No solution (∅)',
      roots: [holds ? '(-∞, ∞)' : '∅'],
      steps: [`Evaluating constant inequality ${b} ${op} ${c}: ${holds ? 'true' : 'false'}.`],
    };
  }
  const rhs = (c - b) / a;
  let finalOp = op;
  const flip = (o: typeof op): typeof op =>
    o === '<' ? '>' : o === '<=' ? '>=' : o === '>' ? '<' : '<=';
  const steps = [`Start: ${a}x + (${b}) ${op} ${c}`, `Subtract ${b}: ${a}x ${op} ${Number((c - b).toPrecision(10))}`];
  if (a < 0) {
    finalOp = flip(op);
    steps.push(`Divide by negative ${a} (flip sign): x ${finalOp} ${Number(rhs.toPrecision(10))}`);
  } else {
    steps.push(`Divide by ${a}: x ${finalOp} ${Number(rhs.toPrecision(10))}`);
  }
  const r = Number(rhs.toPrecision(10));
  const interval =
    finalOp === '<'
      ? `(-∞, ${r})`
      : finalOp === '<='
        ? `(-∞, ${r}]`
        : finalOp === '>'
          ? `(${r}, ∞)`
          : `[${r}, ∞)`;
  return {
    kind: 'exact',
    summary: `x ${finalOp} ${r}  ·  ${interval}`,
    roots: [interval],
    steps,
  };
}

/** Symbolic power-rule derivative of polynomial given highest-to-lowest coefficients. */
export function symbolicPolynomialDerivative(coeffs: number[]): { terms: string; coeffs: number[] } {
  const n = coeffs.length - 1;
  if (n <= 0) return { terms: '0', coeffs: [0] };
  const deriv: number[] = [];
  const pieces: string[] = [];
  for (let i = 0; i < n; i++) {
    const power = n - i;
    const c = coeffs[i] * power;
    deriv.push(c);
    if (Math.abs(c) < 1e-12) continue;
    const newPow = power - 1;
    const coefStr = Math.abs(c) === 1 && newPow > 0 ? '' : String(Number(Math.abs(c).toPrecision(8)));
    const sign = pieces.length === 0 ? (c < 0 ? '-' : '') : c < 0 ? ' - ' : ' + ';
    if (newPow === 0) pieces.push(`${sign}${Number(Math.abs(c).toPrecision(8))}`);
    else if (newPow === 1) pieces.push(`${sign}${coefStr}x`);
    else pieces.push(`${sign}${coefStr}x^${newPow}`);
  }
  return { terms: pieces.join('') || '0', coeffs: deriv };
}

/** Numerical derivative using 5-point central stencil for high accuracy. */
export function numericalDerivative(fn: (x: number) => number, x0: number, h = 1e-5): number {
  const f1 = fn(x0 - 2 * h);
  const f2 = fn(x0 - h);
  const f3 = fn(x0 + h);
  const f4 = fn(x0 + 2 * h);
  return (f1 - 8 * f2 + 8 * f3 - f4) / (12 * h);
}

/** Composite Simpson's Rule definite integral ∫[a,b] f(x) dx. */
export function numericalIntegral(fn: (x: number) => number, a: number, b: number, n = 400): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Integration bounds must be finite numbers.');
  if (a === b) return 0;
  const steps = n % 2 === 0 ? Math.max(20, Math.min(4000, n)) : Math.max(20, Math.min(4000, n + 1));
  const h = (b - a) / steps;
  let sum = fn(a) + fn(b);
  for (let i = 1; i < steps; i++) {
    const val = fn(a + i * h);
    if (!Number.isFinite(val)) throw new Error(`Discontinuity or undefined value encountered near x = ${(a + i * h).toPrecision(6)}.`);
    sum += (i % 2 === 0 ? 2 : 4) * val;
  }
  return (sum * h) / 3;
}

/** Bounded summation Σ and product Π over integer index k = start..end. */
export function computeSeries(
  fn: (k: number) => number,
  start: number,
  end: number,
  mode: 'sum' | 'prod',
): number {
  const lo = Math.round(start);
  const hi = Math.round(end);
  if (hi < lo) throw new Error('Series end index must be ≥ start index.');
  if (hi - lo > 100_000) throw new Error('Series range is capped at 100,000 terms for responsive performance.');
  let acc = mode === 'sum' ? 0 : 1;
  for (let k = lo; k <= hi; k++) {
    const v = fn(k);
    if (!Number.isFinite(v)) throw new Error(`Non-finite term encountered at k = ${k}.`);
    acc = mode === 'sum' ? acc + v : acc * v;
  }
  return acc;
}

// =========================================================================
// 5. STATISTICS & PROBABILITY
// =========================================================================

export interface StatsSummary {
  count: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  variancePop: number;
  varianceSample: number;
  stdDevPop: number;
  stdDevSample: number;
}

export function parseNumberList(raw: string): number[] {
  const list = raw
    .trim()
    .split(/[\s,;\n]+/)
    .filter(Boolean)
    .map((tok) => {
      const n = Number(tok);
      if (!Number.isFinite(n)) throw new Error(`Invalid numeric value "${tok}".`);
      return n;
    });
  if (list.length === 0) throw new Error('Enter at least one number.');
  return list;
}

function quantileSorted(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function computeStatistics(values: number[]): StatsSummary {
  if (values.length === 0) throw new Error('Dataset cannot be empty.');
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = quantileSorted(sorted, 0.5);
  const q1 = quantileSorted(sorted, 0.25);
  const q3 = quantileSorted(sorted, 0.75);
  const sqDiff = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  const variancePop = sqDiff / n;
  const varianceSample = n > 1 ? sqDiff / (n - 1) : 0;

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const f = (freq.get(v) || 0) + 1;
    freq.set(v, f);
    if (f > maxFreq) maxFreq = f;
  }
  const modes = maxFreq > 1 ? Array.from(freq.entries()).filter(([, f]) => f === maxFreq).map(([v]) => v) : [];

  return {
    count: n,
    sum,
    mean,
    median,
    modes,
    min: sorted[0],
    max: sorted[n - 1],
    range: sorted[n - 1] - sorted[0],
    q1,
    q3,
    iqr: q3 - q1,
    variancePop,
    varianceSample,
    stdDevPop: Math.sqrt(variancePop),
    stdDevSample: Math.sqrt(varianceSample),
  };
}

export function linearRegression(xs: number[], ys: number[]) {
  if (xs.length !== ys.length || xs.length < 2) {
    throw new Error('Provide matching X and Y lists with at least 2 points.');
  }
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0) throw new Error('All X values are identical; slope is undefined.');
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slope, intercept, r2, equation: `y = ${Number(slope.toPrecision(6))}x ${intercept >= 0 ? '+' : '-'} ${Number(Math.abs(intercept).toPrecision(6))}` };
}

/** Abramowitz-Stegun error function approximation (max error ~1.5e-7). */
function erf(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalDistribution(x: number, mean = 0, stdDev = 1) {
  if (stdDev <= 0) throw new Error('Standard deviation must be positive.');
  const z = (x - mean) / stdDev;
  const pdf = Math.exp(-0.5 * z * z) / (stdDev * Math.sqrt(2 * Math.PI));
  const cdf = 0.5 * (1 + erf(z / Math.SQRT2));
  return { z, pdf, cdf };
}

export function binomialProbability(n: number, k: number, p: number) {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
    throw new Error('Binomial requires integers with 0 ≤ k ≤ n.');
  }
  if (p < 0 || p > 1) throw new Error('Probability p must be between 0 and 1.');
  if (n > 250) throw new Error('Binomial helper supports n ≤ 250 for exact BigInt combinations.');
  const pmf = (i: number) => Number(bigChoose(n, i)) * Math.pow(p, i) * Math.pow(1 - p, n - i);
  const exact = pmf(k);
  let cdf = 0;
  for (let i = 0; i <= k; i++) cdf += pmf(i);
  return { pmf: exact, cdf: Math.min(1, cdf) };
}

// =========================================================================
// 6. UNIT CONVERSIONS (10 Physical Categories)
// =========================================================================

export interface UnitCategory {
  id: string;
  label: string;
  baseUnit: string;
  units: Array<{ id: string; label: string; toBase: number }>;
  isTemperature?: boolean;
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    baseUnit: 'm',
    units: [
      { id: 'mm', label: 'Millimeter (mm)', toBase: 0.001 },
      { id: 'cm', label: 'Centimeter (cm)', toBase: 0.01 },
      { id: 'm', label: 'Meter (m)', toBase: 1 },
      { id: 'km', label: 'Kilometer (km)', toBase: 1000 },
      { id: 'in', label: 'Inch (in)', toBase: 0.0254 },
      { id: 'ft', label: 'Foot (ft)', toBase: 0.3048 },
      { id: 'yd', label: 'Yard (yd)', toBase: 0.9144 },
      { id: 'mi', label: 'Mile (mi)', toBase: 1609.344 },
      { id: 'au', label: 'Astronomical Unit (AU)', toBase: 1.495978707e11 },
      { id: 'ly', label: 'Light-year (ly)', toBase: 9.4607304725808e15 },
    ],
  },
  {
    id: 'mass',
    label: 'Mass',
    baseUnit: 'kg',
    units: [
      { id: 'mg', label: 'Milligram (mg)', toBase: 1e-6 },
      { id: 'g', label: 'Gram (g)', toBase: 0.001 },
      { id: 'kg', label: 'Kilogram (kg)', toBase: 1 },
      { id: 't', label: 'Metric Ton (t)', toBase: 1000 },
      { id: 'oz', label: 'Ounce (oz)', toBase: 0.028349523125 },
      { id: 'lb', label: 'Pound (lb)', toBase: 0.45359237 },
    ],
  },
  {
    id: 'temperature',
    label: 'Temperature',
    baseUnit: 'C',
    isTemperature: true,
    units: [
      { id: 'C', label: 'Celsius (°C)', toBase: 1 },
      { id: 'F', label: 'Fahrenheit (°F)', toBase: 1 },
      { id: 'K', label: 'Kelvin (K)', toBase: 1 },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    baseUnit: 'm²',
    units: [
      { id: 'cm2', label: 'Square cm (cm²)', toBase: 0.0001 },
      { id: 'm2', label: 'Square m (m²)', toBase: 1 },
      { id: 'ha', label: 'Hectare (ha)', toBase: 10000 },
      { id: 'km2', label: 'Square km (km²)', toBase: 1e6 },
      { id: 'acre', label: 'Acre', toBase: 4046.8564224 },
      { id: 'sqft', label: 'Square ft (ft²)', toBase: 0.09290304 },
    ],
  },
  {
    id: 'volume',
    label: 'Volume',
    baseUnit: 'L',
    units: [
      { id: 'mL', label: 'Milliliter (mL)', toBase: 0.001 },
      { id: 'L', label: 'Liter (L)', toBase: 1 },
      { id: 'm3', label: 'Cubic meter (m³)', toBase: 1000 },
      { id: 'tsp', label: 'Teaspoon (US)', toBase: 0.00492892159375 },
      { id: 'cup', label: 'Cup (US)', toBase: 0.2365882365 },
      { id: 'gal', label: 'Gallon (US)', toBase: 3.785411784 },
    ],
  },
  {
    id: 'time',
    label: 'Time',
    baseUnit: 's',
    units: [
      { id: 'ms', label: 'Millisecond (ms)', toBase: 0.001 },
      { id: 's', label: 'Second (s)', toBase: 1 },
      { id: 'min', label: 'Minute (min)', toBase: 60 },
      { id: 'hr', label: 'Hour (hr)', toBase: 3600 },
      { id: 'day', label: 'Day', toBase: 86400 },
      { id: 'yr', label: 'Year (365.25 d)', toBase: 31557600 },
    ],
  },
  {
    id: 'speed',
    label: 'Speed',
    baseUnit: 'm/s',
    units: [
      { id: 'ms', label: 'm/s', toBase: 1 },
      { id: 'kmh', label: 'km/h', toBase: 1 / 3.6 },
      { id: 'mph', label: 'mph', toBase: 0.44704 },
      { id: 'kn', label: 'Knots', toBase: 0.5144444444444445 },
      { id: 'c', label: 'Speed of light (c)', toBase: 299792458 },
    ],
  },
  {
    id: 'data',
    label: 'Data (SI & Binary)',
    baseUnit: 'B',
    units: [
      { id: 'b', label: 'Bit (b)', toBase: 0.125 },
      { id: 'B', label: 'Byte (B)', toBase: 1 },
      { id: 'KB', label: 'Kilobyte (KB)', toBase: 1000 },
      { id: 'KiB', label: 'Kibibyte (KiB)', toBase: 1024 },
      { id: 'MB', label: 'Megabyte (MB)', toBase: 1e6 },
      { id: 'MiB', label: 'Mebibyte (MiB)', toBase: 1048576 },
      { id: 'GB', label: 'Gigabyte (GB)', toBase: 1e9 },
      { id: 'GiB', label: 'Gibibyte (GiB)', toBase: 1073741824 },
      { id: 'TB', label: 'Terabyte (TB)', toBase: 1e12 },
    ],
  },
  {
    id: 'energy',
    label: 'Energy',
    baseUnit: 'J',
    units: [
      { id: 'J', label: 'Joule (J)', toBase: 1 },
      { id: 'kJ', label: 'Kilojoule (kJ)', toBase: 1000 },
      { id: 'cal', label: 'Calorie (cal)', toBase: 4.184 },
      { id: 'kcal', label: 'Kilocalorie (kcal)', toBase: 4184 },
      { id: 'Wh', label: 'Watt-hour (Wh)', toBase: 3600 },
      { id: 'kWh', label: 'Kilowatt-hour (kWh)', toBase: 3.6e6 },
      { id: 'eV', label: 'Electronvolt (eV)', toBase: 1.602176634e-19 },
    ],
  },
  {
    id: 'angle',
    label: 'Angle',
    baseUnit: 'rad',
    units: [
      { id: 'deg', label: 'Degrees (°)', toBase: Math.PI / 180 },
      { id: 'rad', label: 'Radians (rad)', toBase: 1 },
      { id: 'grad', label: 'Gradians (gon)', toBase: Math.PI / 200 },
      { id: 'turn', label: 'Turns', toBase: 2 * Math.PI },
    ],
  },
];

export function convertUnit(categoryId: string, value: number, fromUnitId: string, toUnitId: string): number {
  const cat = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) throw new Error(`Unknown unit category "${categoryId}".`);
  if (!Number.isFinite(value)) throw new Error('Enter a valid finite number.');
  if (cat.isTemperature) {
    let c = value;
    if (fromUnitId === 'F') c = ((value - 32) * 5) / 9;
    else if (fromUnitId === 'K') c = value - 273.15;
    if (toUnitId === 'C') return c;
    if (toUnitId === 'F') return (c * 9) / 5 + 32;
    if (toUnitId === 'K') return c + 273.15;
    throw new Error('Unknown temperature unit.');
  }
  const from = cat.units.find((u) => u.id === fromUnitId);
  const to = cat.units.find((u) => u.id === toUnitId);
  if (!from || !to) throw new Error('Unknown unit selected.');
  return (value * from.toBase) / to.toBase;
}
