import type { BaseConversions, DigitAnalysis, DigitSearchMatch, DigitSearchResult } from '../types';

const BENFORD_EXPECTED = [
  0,
  30.1, // 1
  17.6, // 2
  12.5, // 3
  9.7,  // 4
  7.9,  // 5
  6.7,  // 6
  5.8,  // 7
  5.1,  // 8
  4.6,  // 9
];

/** Extract pure digit characters from any numeric string (skipping sign & decimal point). */
export function extractDigitsOnly(text: string): string {
  if (text.includes('× 10^')) {
    return text.split('×')[0].replace(/\D/g, '');
  }
  return text.replace(/\D/g, '');
}

/** Count 0–9 digit frequencies, trailing zeros, digit sum, digital root, and Benford reference. */
export function computeDigitAnalysis(fullText: string): DigitAnalysis {
  const digits = extractDigitsOnly(fullText);
  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let digitSum = 0;
  let evenCount = 0;
  let oddCount = 0;

  for (let i = 0; i < digits.length; i++) {
    const code = digits.charCodeAt(i) - 48;
    if (code >= 0 && code <= 9) {
      counts[code]++;
      digitSum += code;
      if ((code & 1) === 0) evenCount++;
      else oddCount++;
    }
  }

  let trailingZeros = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    if (digits[i] === '0') trailingZeros++;
    else break;
  }

  const totalDigits = digits.length || 1;
  const percentages = counts.map((c) => (c / totalDigits) * 100);
  const leadingDigit = digits.length > 0 ? Number(digits[0]) : 0;
  const digitalRoot = digitSum === 0 ? 0 : 1 + ((digitSum - 1) % 9);

  let mostFrequentDigit = 0;
  let leastFrequentDigit = 0;
  for (let d = 1; d < 10; d++) {
    if (counts[d] > counts[mostFrequentDigit]) mostFrequentDigit = d;
    if (counts[d] < counts[leastFrequentDigit]) leastFrequentDigit = d;
  }

  return {
    counts,
    percentages,
    totalDigits: digits.length,
    leadingDigit,
    trailingZeros,
    digitSum,
    digitalRoot,
    evenCount,
    oddCount,
    mostFrequentDigit,
    leastFrequentDigit,
    benfordExpectedPct: BENFORD_EXPECTED,
  };
}

/** Paginate through massive numeric strings in constant memory per slice. */
export function paginateDigits(
  fullText: string,
  page: number,
  pageSize = 5_000,
): { slice: string; page: number; totalPages: number; startIndex: number; endIndex: number; totalLength: number } {
  const safeSize = Math.max(200, pageSize);
  const totalLength = fullText.length;
  const totalPages = Math.max(1, Math.ceil(totalLength / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
  const startRaw = (safePage - 1) * safeSize;
  const endRaw = Math.min(totalLength, startRaw + safeSize);
  return {
    slice: fullText.slice(startRaw, endRaw),
    page: safePage,
    totalPages,
    startIndex: startRaw + 1,
    endIndex: endRaw,
    totalLength,
  };
}

/** Search for substring occurrences inside any calculated result (exact 1-based offset). */
export function searchInDigits(
  fullText: string,
  rawQuery: string,
  maxMatches = 250,
): DigitSearchResult {
  const query = rawQuery.trim();
  if (!query) {
    return { query: '', totalFound: 0, capped: false, matches: [] };
  }

  const matches: DigitSearchMatch[] = [];
  let idx = 0;
  let totalFound = 0;
  let capped = false;

  while (idx <= fullText.length - query.length) {
    const found = fullText.indexOf(query, idx);
    if (found === -1) break;
    totalFound++;
    if (matches.length < maxMatches) {
      matches.push({
        position: found + 1,
        rawIndex: found,
        before: fullText.slice(Math.max(0, found - 16), found),
        match: query,
        after: fullText.slice(found + query.length, found + query.length + 16),
      });
    } else {
      capped = true;
    }
    idx = found + 1;
    if (totalFound >= 5_000) {
      capped = true;
      break;
    }
  }

  return { query, totalFound, capped, matches };
}

/** Convert an exact integer string (including huge BigInt) to Binary, Octal, Decimal, Hex, and Base64. */
export function convertIntegerBases(rawValue: string): BaseConversions {
  const cleaned = rawValue.trim().replaceAll(',', '').replaceAll('_', '');
  if (!cleaned) {
    return { ok: false, reason: 'Enter an integer to convert across bases.' };
  }

  let value: bigint;
  try {
    if (/^-?0x[0-9a-f]+$/i.test(cleaned)) {
      value = BigInt(cleaned);
    } else if (/^-?0b[01]+$/i.test(cleaned)) {
      value = BigInt(cleaned);
    } else if (/^-?0o[0-7]+$/i.test(cleaned)) {
      value = BigInt(cleaned);
    } else if (/^-?\d+$/.test(cleaned)) {
      value = BigInt(cleaned);
    } else {
      return {
        ok: false,
        reason: 'Base conversion requires an exact integer (decimals and scientific towers cannot be converted directly). Enter any integer below to convert it.',
      };
    }
  } catch {
    return { ok: false, reason: 'Could not parse integer value.' };
  }

  const negative = value < 0n;
  const abs = negative ? -value : value;
  const sign = negative ? '-' : '';

  if (abs.toString(10).length > 100_000) {
    return {
      ok: false,
      reason: 'Integer exceeds 100,000 digits — enter a smaller integer below to convert instantaneously in your browser.',
    };
  }

  const binaryBody = abs.toString(2);
  const hexBody = abs.toString(16).toUpperCase();
  const octalBody = abs.toString(8);
  const decimalBody = abs.toString(10);

  // Convert hex bytes to Base64 cleanly in browser & Node
  const paddedHex = hexBody.length % 2 === 1 ? `0${hexBody}` : hexBody;
  const byteLen = paddedHex.length / 2;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = parseInt(paddedHex.slice(i * 2, i * 2 + 2), 16);
  }
  let base64 = '';
  if (typeof btoa === 'function') {
    let binStr = '';
    for (let i = 0; i < bytes.length; i++) binStr += String.fromCharCode(bytes[i]);
    base64 = sign + btoa(binStr);
  } else {
    base64 = sign + Buffer.from(bytes).toString('base64');
  }

  return {
    ok: true,
    negative,
    decimal: sign + decimalBody,
    binary: sign + binaryBody,
    octal: sign + octalBody,
    hex: sign + hexBody,
    base64,
    bitLength: abs === 0n ? 1 : binaryBody.length,
  };
}
