import { describe, expect, it } from 'vitest';
import {
  assertBandwidthAvailable,
  assertDestinationSlot,
  assertFeatureEnabled,
  assertIngestProtocolAllowed,
  assertScheduleAllowed,
  assertSeatSlot,
  assertStorageQuota,
  assertStreamKeySlot,
  generateRecurringDates,
  getEffectivePlan,
  PlanLimitError,
  type PlanRecord,
} from './limits.js';

const freePlan: PlanRecord = {
  code: 'free',
  name: 'Free',
  priceMonthCents: 0,
  priceYearCents: 0,
  maxDestinations: 2,
  maxHeight: 720,
  seats: 1,
  storageBytes: 1_000_000_000,
  bandwidthBytesMonth: 100_000_000_000,
  prerecordedMaxSeconds: 900,
  liveSessionMaxSeconds: 3600,
  streamKeys: 1,
  studioGuests: 4,
  scheduledCap: 3,
  scheduleAheadDays: 60,
  allowedIngest: ['rtmp'],
  features: [],
};

describe('plan limits', () => {
  it('blocks a 3rd destination on Free plan', () => {
    const eff = getEffectivePlan(freePlan);
    expect(() => assertDestinationSlot(eff, 1)).not.toThrow();
    expect(() => assertDestinationSlot(eff, 2)).toThrowError(PlanLimitError);
  });

  it('blocks a 4th scheduled stream on Free plan', () => {
    const eff = getEffectivePlan(freePlan);
    const soon = new Date(Date.now() + 60_000);
    expect(() =>
      assertScheduleAllowed(eff, { activeScheduledCount: 2, scheduledAt: soon, durationSeconds: 120 })
    ).not.toThrow();
    expect(() =>
      assertScheduleAllowed(eff, { activeScheduledCount: 3, scheduledAt: soon, durationSeconds: 120 })
    ).toThrowError(PlanLimitError);
  });

  it('blocks >15 minute video on Free plan', () => {
    const eff = getEffectivePlan(freePlan);
    const soon = new Date(Date.now() + 60_000);
    expect(() =>
      assertScheduleAllowed(eff, { activeScheduledCount: 0, scheduledAt: soon, durationSeconds: 960 })
    ).toThrowError(PlanLimitError);
  });

  it('blocks >60 days ahead', () => {
    const eff = getEffectivePlan(freePlan);
    const far = new Date(Date.now() + 61 * 24 * 60 * 60 * 1000);
    expect(() =>
      assertScheduleAllowed(eff, { activeScheduledCount: 0, scheduledAt: far, durationSeconds: 60 })
    ).toThrowError(PlanLimitError);
  });

  it('applies addons to effective plan', () => {
    const eff = getEffectivePlan(freePlan, [{ kind: 'destinations_5', quantity: 1 }]);
    expect(eff.maxDestinations).toBe(7);
    expect(() => assertDestinationSlot(eff, 6)).not.toThrow();
    expect(() => assertStorageQuota(eff, 900_000_000, 200_000_000)).toThrowError(PlanLimitError);
  });

  it('enforces stream key count and protocol restrictions on Free plan', () => {
    const eff = getEffectivePlan(freePlan);
    expect(() => assertStreamKeySlot(eff, 0)).not.toThrow();
    expect(() => assertStreamKeySlot(eff, 1)).toThrowError(PlanLimitError);

    expect(assertIngestProtocolAllowed(eff, 'rtmp')).toBe('rtmp');
    expect(() => assertIngestProtocolAllowed(eff, 'rtmps')).toThrowError(PlanLimitError);
    expect(() => assertIngestProtocolAllowed(eff, 'srt')).toThrowError(PlanLimitError);
    expect(() => assertIngestProtocolAllowed(eff, 'webrtc')).toThrowError(PlanLimitError);

    expect(() => assertBandwidthAvailable(eff, 50_000_000_000)).not.toThrow();
    expect(() => assertBandwidthAvailable(eff, 100_000_000_000)).toThrowError(PlanLimitError);
  });

  it('enforces seat limits, feature gates, and recurring date generation', () => {
    const eff = getEffectivePlan(freePlan);
    expect(() => assertSeatSlot(eff, 1)).toThrowError(PlanLimitError);
    expect(() => assertFeatureEnabled(eff, 'players', 'basic', 'Players')).toThrowError(
      PlanLimitError
    );
    expect(() => assertFeatureEnabled(eff, 'repeat', 'standard', 'Repeat')).toThrowError(
      PlanLimitError
    );

    const start = new Date('2026-12-14T10:00:00Z');
    const weekly = generateRecurringDates(start, 1, 'week', 3);
    expect(weekly).toHaveLength(3);
    expect(weekly[0]?.toISOString()).toBe('2026-12-14T10:00:00.000Z');
    expect(weekly[1]?.toISOString()).toBe('2026-12-21T10:00:00.000Z');
    expect(weekly[2]?.toISOString()).toBe('2026-12-28T10:00:00.000Z');
  });
});
