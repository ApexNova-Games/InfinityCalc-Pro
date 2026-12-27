import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bigGcd,
  bigLcm,
  binomialProbability,
  complexAdd,
  complexDiv,
  complexMul,
  computeSeries,
  computeStatistics,
  convertUnit,
  eigenvalues2x2,
  formatComplex,
  formatRational,
  linearRegression,
  matrixDeterminant,
  matrixInverse,
  matrixMul,
  matrixRank,
  matrixTrace,
  matrixTranspose,
  normalDistribution,
  numericalDerivative,
  numericalIntegral,
  parseComplex,
  parseRational,
  rationalAdd,
  rationalDiv,
  rationalMul,
  rationalToDecimal,
  rationalToMixed,
  solveLinear,
  solveLinearInequality,
  solveLinearSystem,
  solvePolynomialRoots,
  solveQuadratic,
  symbolicPolynomialDerivative,
  vectorOps,
} from './advanced';
import { compileRealFunction, findIntersections } from './graphing';
import { evaluateBigExpression } from './engine';

test('exact BigInt rational arithmetic simplifies fractions accurately', () => {
  const a = parseRational('1/3');
  const b = parseRational('1/6');
  assert.equal(formatRational(rationalAdd(a, b)), '1/2');
  assert.equal(formatRational(rationalMul(parseRational('3/4'), parseRational('8/9'))), '2/3');
  assert.equal(formatRational(rationalDiv(parseRational('5/6'), parseRational('5/12'))), '2');
  assert.equal(rationalToMixed(parseRational('7/3')), '2 1/3');
  assert.equal(rationalToDecimal(parseRational('1/8'), 10), '0.125');
  assert.equal(bigGcd(48n, 180n), 12n);
  assert.equal(bigLcm(12n, 18n), 36n);
  // 100-digit integer GCD test
  const huge = 10n ** 99n;
  assert.equal(bigGcd(huge * 3n, huge * 5n), huge);
});

test('complex numbers parse, multiply, divide, and format accurately', () => {
  const z1 = parseComplex('3+4i');
  const z2 = parseComplex('1-2i');
  assert.equal(formatComplex(complexAdd(z1, z2)), '4 + 2i');
  assert.equal(formatComplex(complexMul(z1, z2)), '11 - 2i');
  const div = complexDiv(z1, z2);
  assert.ok(Math.abs(div.re - -1) < 1e-10);
  assert.ok(Math.abs(div.im - 2) < 1e-10);
});

test('scientific engine handles inverse trig, hyperbolic, implicit multiply, and domain guards', () => {
  assert.equal(evaluateBigExpression('sin(30)', { angleMode: 'DEG' }).fullText.slice(0, 3), '0.5');
  assert.equal(evaluateBigExpression('sin(180)', { angleMode: 'DEG' }).fullText, '0');
  assert.equal(evaluateBigExpression('cos(90)', { angleMode: 'DEG' }).fullText, '0');
  assert.equal(evaluateBigExpression('asin(0.5)', { angleMode: 'DEG' }).fullText.slice(0, 2), '30');
  assert.ok(Math.abs(Number(evaluateBigExpression('sinh(0)').fullText)) < 1e-12);
  assert.ok(Math.abs(Number(evaluateBigExpression('cosh(0)').fullText) - 1) < 1e-12);
  assert.equal(evaluateBigExpression('2(3+4)').fullText, '14');
  assert.equal(evaluateBigExpression('gcd(48, 180)').fullText, '12');
  assert.equal(evaluateBigExpression('lcm(12, 18)').fullText, '36');
  assert.equal(evaluateBigExpression('nroot(27, 3)').fullText.slice(0, 1), '3');
  assert.equal(evaluateBigExpression('logb(1024, 2)').fullText.slice(0, 2), '10');
  assert.equal(evaluateBigExpression('mem+5', { memValue: '10' }).fullText, '15');
  assert.throws(() => evaluateBigExpression('tan(90)', { angleMode: 'DEG' }), /undefined/);
  assert.throws(() => evaluateBigExpression('asin(2)'), /domain/);
  assert.throws(() => evaluateBigExpression('ln(0)'), /x > 0/);
});

test('matrices, determinants, inverses, rank, eigenvalues, and vectors match known values', () => {
  const A = [
    [4, 7],
    [2, 6],
  ];
  assert.ok(Math.abs(matrixDeterminant(A) - 10) < 1e-10);
  assert.equal(matrixTrace(A), 10);
  assert.equal(matrixRank(A), 2);
  const inv = matrixInverse(A);
  const prod = matrixMul(A, inv);
  assert.ok(Math.abs(prod[0][0] - 1) < 1e-10);
  assert.ok(Math.abs(prod[0][1]) < 1e-10);
  assert.ok(Math.abs(prod[1][1] - 1) < 1e-10);
  const tr = matrixTranspose(A);
  assert.equal(tr[0][1], 2);
  const ev = eigenvalues2x2([
    [2, 0],
    [0, 5],
  ]);
  const vals = ev.map((e) => e.re).sort((a, b) => a - b);
  assert.deepEqual(vals, [2, 5]);
  const v = vectorOps([1, 2, 3], [4, 5, 6]);
  assert.equal(v.dot, 32);
  assert.deepEqual(v.cross, [-3, 6, -3]);
});

test('equation solvers, calculus, and series match analytical ground truth', () => {
  assert.deepEqual(solveLinear(2, 4, 10).roots, ['3']);
  assert.deepEqual(solveQuadratic(1, -5, 6).roots.sort(), ['2', '3']);
  assert.equal(solveQuadratic(1, 0, 1).roots[0], 'i');
  const cubic = solvePolynomialRoots([1, -6, 11, -6]); // (x-1)(x-2)(x-3)
  const sortedReal = cubic.roots.map(Number).sort((a, b) => a - b);
  assert.ok(Math.abs(sortedReal[0] - 1) < 1e-6);
  assert.ok(Math.abs(sortedReal[1] - 2) < 1e-6);
  assert.ok(Math.abs(sortedReal[2] - 3) < 1e-6);
  const sys = solveLinearSystem(
    [
      [2, 1],
      [1, -1],
    ],
    [5, 1],
  );
  assert.equal(sys.roots[0], 'x1 = 2');
  assert.equal(sys.roots[1], 'x2 = 1');
  assert.ok(solveLinearInequality(-2, 4, '<', 10).summary.includes('x > -3'));

  const sym = symbolicPolynomialDerivative([3, -2, 5, -7]);
  assert.equal(sym.terms, '9x^2 - 4x + 5');
  assert.ok(Math.abs(numericalDerivative((x) => x ** 3, 2) - 12) < 1e-6);
  assert.ok(Math.abs(numericalIntegral((x) => x * x, 0, 3) - 9) < 1e-6);
  assert.equal(computeSeries((k) => k, 1, 100, 'sum'), 5050);
  assert.equal(computeSeries((k) => k, 1, 5, 'prod'), 120);
});

test('statistics, regression, probability, and unit conversions are exact', () => {
  const st = computeStatistics([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(st.mean, 5);
  assert.equal(st.median, 4.5);
  assert.deepEqual(st.modes, [4]);
  assert.ok(Math.abs(st.stdDevPop - 2) < 1e-10);
  const reg = linearRegression([1, 2, 3, 4], [3, 5, 7, 9]);
  assert.ok(Math.abs(reg.slope - 2) < 1e-10);
  assert.ok(Math.abs(reg.intercept - 1) < 1e-10);
  assert.ok(Math.abs(reg.r2 - 1) < 1e-10);
  assert.ok(Math.abs(normalDistribution(0).cdf - 0.5) < 1e-6);
  assert.ok(Math.abs(binomialProbability(4, 2, 0.5).pmf - 0.375) < 1e-10);
  assert.ok(Math.abs(convertUnit('temperature', 100, 'C', 'F') - 212) < 1e-10);
  assert.ok(Math.abs(convertUnit('length', 1, 'mi', 'km') - 1.609344) < 1e-10);
  assert.equal(convertUnit('data', 1, 'KiB', 'B'), 1024);
});

test('safe graphing parser blocks code injection and finds intersections accurately', () => {
  const f = compileRealFunction('x^2');
  const g = compileRealFunction('2x + 3');
  const pts = findIntersections(f, g, -5, 5);
  assert.equal(pts.length, 2);
  assert.ok(Math.abs(pts[0].x - -1) < 1e-3);
  assert.ok(Math.abs(pts[1].x - 3) < 1e-3);
  assert.throws(() => compileRealFunction('window.alert(1)'));
  assert.throws(() => compileRealFunction('constructor("return 1")()'));
});
