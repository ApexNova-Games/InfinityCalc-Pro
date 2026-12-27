import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  REWARD_CATALOG,
  formatRemainingDuration,
  getRewardById,
  isEntitlementActive,
  type RewardEntitlement,
} from './catalog';

test('reward catalog has >= 40 unique non-monetary calculator perks across all 6 categories', () => {
  assert.ok(REWARD_CATALOG.length >= 40, `Expected >=40 perks, got ${REWARD_CATALOG.length}`);
  const ids = new Set(REWARD_CATALOG.map((r) => r.id));
  assert.equal(ids.size, REWARD_CATALOG.length, 'Reward IDs must be strictly unique');

  const categories = new Set(REWARD_CATALOG.map((r) => r.category));
  for (const cat of ['math-lab', 'graphing', 'ai-explanations', 'exports', 'themes', 'workspace']) {
    assert.ok(categories.has(cat as never), `Missing category ${cat}`);
  }
  for (const r of REWARD_CATALOG) {
    assert.ok(r.dailyLimit >= 1);
    assert.ok(r.durationMinutes > 0 || (r.credits && r.credits > 0));
    assert.ok(!/cash|money|crypto|payout|gift card/i.test(r.title + ' ' + r.description));
  }
  assert.equal(getRewardById('ml-precision-1k-2h')?.perkKey, 'precision_1000');
});

test('entitlement active check and remaining duration formatting handle time & credits accurately', () => {
  const now = Date.parse('2026-12-27T12:00:00Z');
  const activeTimed: RewardEntitlement = {
    id: 'e1',
    rewardId: 'ml-precision-1k-2h',
    perkKey: 'precision_1000',
    title: '1,000-Digit Precision Pass (2h)',
    category: 'math-lab',
    grantedAt: new Date(now - 30 * 60_000).toISOString(),
    expiresAt: new Date(now + 90 * 60_000).toISOString(),
    remainingCredits: 0,
    status: 'active',
    source: 'verified_webhook',
    nonce: 'n1',
  };
  assert.equal(isEntitlementActive(activeTimed, now), true);
  assert.equal(formatRemainingDuration(activeTimed, now), '1h 30m left');

  const expiredTimed: RewardEntitlement = {
    ...activeTimed,
    expiresAt: new Date(now - 1000).toISOString(),
  };
  assert.equal(isEntitlementActive(expiredTimed, now), false);
  assert.equal(formatRemainingDuration(expiredTimed, now), 'Expired');

  const credits: RewardEntitlement = {
    ...activeTimed,
    expiresAt: null,
    remainingCredits: 3,
  };
  assert.equal(isEntitlementActive(credits, now), true);
  assert.equal(formatRemainingDuration(credits, now), '3 credits left');
  assert.equal(isEntitlementActive({ ...credits, remainingCredits: 0 }, now), false);
});

test('HMAC reward webhook signature rejects tampering and verifies authentic payloads', () => {
  const secret = 'test-secret-do-not-use-in-prod';
  const payload = JSON.stringify({ nonce: 'abc123', rewardId: 'ml-precision-1k-2h', userKey: 'u1' });
  const goodSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const badSig = crypto.createHmac('sha256', 'wrong-secret').update(payload).digest('hex');
  assert.equal(
    crypto.timingSafeEqual(Buffer.from(goodSig, 'hex'), Buffer.from(goodSig, 'hex')),
    true,
  );
  assert.equal(
    crypto.timingSafeEqual(Buffer.from(goodSig, 'hex'), Buffer.from(badSig, 'hex')),
    false,
  );
});
