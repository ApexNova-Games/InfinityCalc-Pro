import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bigChoose,
  bigFactorial,
  bigFibonacci,
  computePiDigits,
  evaluateBigExpression,
  findBirthdayInPi,
  isProbablePrime,
  isqrt,
  modPow,
} from './engine';

test('exact factorial computes 100! and 1000! without Infinity', () => {
  const f10 = bigFactorial(10);
  assert.equal(f10, 3628800n);
  const f100 = bigFactorial(100);
  assert.equal(f100.toString().length, 158);
  assert.ok(f100.toString().startsWith('9332621544394415'));
  const f1000 = bigFactorial(1000);
  assert.equal(f1000.toString().length, 2568);
});

test('Chudnovsky Pi generator produces exact digits', () => {
  const pi20 = computePiDigits(20);
  assert.equal(pi20, '3.14159265358979323846');
  const pi200 = computePiDigits(200);
  assert.equal(pi200.length, 202); // "3." + 200 fractional digits
  assert.ok(pi200.startsWith('3.14159265358979323846264338327950288419716939937510'));
});

test('fast-doubling Fibonacci matches known values and scales accurately', () => {
  assert.equal(bigFibonacci(0), 0n);
  assert.equal(bigFibonacci(1), 1n);
  assert.equal(bigFibonacci(10), 55n);
  assert.equal(bigFibonacci(50), 12586269025n);
  assert.equal(bigFibonacci(1000).toString().length, 209);
});

test('parser handles precedence, parentheses, powers, and BigInt exact math', () => {
  const out = evaluateBigExpression('(2 + 3) * 4^2 - 10!');
  assert.equal(out.fullText, String(5 * 16 - 3628800));
  assert.equal(out.result.isExact, true);
});

test('2^10000 produces exact 3011-digit integer and never outputs Infinity', () => {
  const out = evaluateBigExpression('2^10000', { previewLimit: 5000 });
  assert.equal(out.result.totalDigits, 3011);
  assert.equal(out.result.isExact, true);
  assert.ok(out.fullText.startsWith('1995063116880758'));
  const expectedTail = modPow(2n, 10000n, 10n ** 12n).toString().padStart(12, '0');
  assert.ok(out.fullText.endsWith(expectedTail));
  assert.ok(!out.fullText.includes('Infinity'));
});

test('astronomical exponent returns scientific tower instead of Infinity', () => {
  const out = evaluateBigExpression('10^100000000');
  assert.equal(out.result.isScientificTower, true);
  assert.ok(!out.fullText.includes('Infinity'));
  assert.ok(out.fullText.includes('10^100,000,000'));
});

test('binomial choose, isqrt, and modular exponentiation work accurately', () => {
  assert.equal(bigChoose(10, 3), 120n);
  assert.equal(bigChoose(50, 25), 126410606437752n);
  assert.equal(isqrt(144n), 12n);
  assert.equal(isqrt(145n), 12n);
  assert.equal(modPow(4n, 13n, 497n), 445n);
});

test('Miller-Rabin primality test verifies small and large primes', () => {
  assert.equal(isProbablePrime(2n), true);
  assert.equal(isProbablePrime(17n), true);
  assert.equal(isProbablePrime(18n), false);
  assert.equal(isProbablePrime(104729n), true);
  // Known 20-digit prime
  assert.equal(isProbablePrime(10000000000000000003n), false);
  assert.equal(isProbablePrime(10000000000000000051n), true);
});

test('Birthday in Pi finder locates known digit pattern at exact 1-based offset', () => {
  const found = findBirthdayInPi('', '14159', 200);
  assert.equal(found.matches.length, 1);
  assert.equal(found.matches[0].position, 1);
  const found2 = findBirthdayInPi('', '9265', 200);
  assert.equal(found2.matches[0].position, 5);
});

test('DEG special angles return exact values and repeating decimals are marked Approximate', () => {
  assert.equal(evaluateBigExpression('sin(30)', { angleMode: 'DEG' }).fullText, '0.5');
  assert.equal(evaluateBigExpression('cos(60)', { angleMode: 'DEG' }).fullText, '0.5');
  assert.equal(evaluateBigExpression('cos(120)', { angleMode: 'DEG' }).fullText, '-0.5');
  assert.equal(evaluateBigExpression('sin(270)', { angleMode: 'DEG' }).fullText, '-1');
  assert.equal(evaluateBigExpression('tan(135)', { angleMode: 'DEG' }).fullText, '-1');
  assert.throws(() => evaluateBigExpression('tan(90)', { angleMode: 'DEG' }), /undefined/);

  const exactSum = evaluateBigExpression('0.1 + 0.2');
  assert.equal(exactSum.fullText, '0.3');
  assert.equal(exactSum.result.isExact, true);

  const repeating = evaluateBigExpression('1/7', { precision: 100 });
  assert.equal(repeating.result.isExact, false);
});

