import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDigitAnalysis,
  convertIntegerBases,
  paginateDigits,
  searchInDigits,
} from './analysis';
import { translateOfflineMath } from '../utils/offlineMathTranslator';

test('computeDigitAnalysis counts frequencies, trailing zeros, and digital root', () => {
  const res = computeDigitAnalysis('1200');
  assert.equal(res.totalDigits, 4);
  assert.equal(res.counts[0], 2);
  assert.equal(res.counts[1], 1);
  assert.equal(res.counts[2], 1);
  assert.equal(res.trailingZeros, 2);
  assert.equal(res.leadingDigit, 1);
  assert.equal(res.digitSum, 3);
  assert.equal(res.digitalRoot, 3);
  assert.equal(res.evenCount, 3);
  assert.equal(res.oddCount, 1);
});

test('paginateDigits slices multi-page strings accurately', () => {
  const text = '0123456789'.repeat(120); // 1200 chars
  const p1 = paginateDigits(text, 1, 500);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 500);
  assert.equal(p1.slice.length, 500);
  const p3 = paginateDigits(text, 3, 500);
  assert.equal(p3.startIndex, 1001);
  assert.equal(p3.endIndex, 1200);
  assert.equal(p3.slice.length, 200);
});

test('searchInDigits finds all occurrences with 1-based positions', () => {
  const s = '3141592653589793238462643383279';
  const res = searchInDigits(s, '26');
  assert.equal(res.totalFound, 2);
  assert.equal(res.matches[0].position, 7);
  assert.equal(res.matches[1].position, 22);
});

test('convertIntegerBases handles decimal, binary, octal, hex, and base64', () => {
  const res = convertIntegerBases('255');
  assert.equal(res.ok, true);
  assert.equal(res.binary, '11111111');
  assert.equal(res.octal, '377');
  assert.equal(res.hex, 'FF');
  assert.equal(res.bitLength, 8);
  assert.ok(res.base64 && res.base64.length > 0);

  const decFail = convertIntegerBases('3.14159');
  assert.equal(decFail.ok, false);
});

test('translateOfflineMath parses common English math word problems locally', () => {
  assert.equal(translateOfflineMath('What is the factorial of 10,000?')?.formula, '10000!');
  assert.equal(translateOfflineMath('Compute 2 raised to the power of 262,144')?.formula, '2^262144');
  assert.equal(translateOfflineMath('How many ways can you choose 500 items from 1,000?')?.formula, 'choose(1000,500)');
  assert.equal(translateOfflineMath('Calculate the 50,000th Fibonacci number')?.formula, 'fib(50000)');
  assert.equal(translateOfflineMath('Generate the first 20,000 digits of Pi')?.formula, 'pi(20000)');
  assert.equal(translateOfflineMath('If bacteria double every minute for 10,000 minutes, how many are there?')?.formula, '2^10000');
});
