export type PlanCode = 'free' | 'basic' | 'standard' | 'professional' | 'enterprise';

export type AddonKind =
  | 'destinations_5'
  | 'seats_2'
  | 'storage_10gb'
  | 'bandwidth_1tb'
  | 'stream_24x7';

export interface PlanRecord {
  code: PlanCode;
  name: string;
  priceMonthCents: number;
  priceYearCents: number;
  maxDestinations: number;
  maxHeight: number;
  seats: number;
  storageBytes: number;
  bandwidthBytesMonth: number;
  prerecordedMaxSeconds: number;
  liveSessionMaxSeconds: number;
  streamKeys: number;
  studioGuests: number;
  scheduledCap: number | null;
  scheduleAheadDays: number;
  allowedIngest: string[];
  features: string[];
}

export interface AddonRecord {
  kind: AddonKind;
  quantity: number;
}

export interface EffectivePlan extends PlanRecord {
  has24x7Addon: boolean;
}

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class PlanLimitError extends Error {
  readonly status = 402;
  readonly requiredPlan: PlanCode;
  readonly code: string;

  constructor(message: string, requiredPlan: PlanCode, code = 'PLAN_LIMIT') {
    super(message);
    this.name = 'PlanLimitError';
    this.requiredPlan = requiredPlan;
    this.code = code;
  }
}

export function getEffectivePlan(plan: PlanRecord, addons: AddonRecord[] = []): EffectivePlan {
  let maxDestinations = plan.maxDestinations;
  let seats = plan.seats;
  let storageBytes = plan.storageBytes;
  let bandwidthBytesMonth = plan.bandwidthBytesMonth;
  let has24x7Addon = plan.features.includes('stream_24x7');

  for (const addon of addons) {
    if (addon.kind === 'destinations_5') maxDestinations += 5 * addon.quantity;
    if (addon.kind === 'seats_2') seats += 2 * addon.quantity;
    if (addon.kind === 'storage_10gb') storageBytes += 10_000_000_000 * addon.quantity;
    if (addon.kind === 'bandwidth_1tb') bandwidthBytesMonth += 1_000_000_000_000 * addon.quantity;
    if (addon.kind === 'stream_24x7' && addon.quantity > 0) has24x7Addon = true;
  }

  return {
    ...plan,
    maxDestinations,
    seats,
    storageBytes,
    bandwidthBytesMonth,
    has24x7Addon,
  };
}

function nextPlanFor(code: PlanCode): PlanCode {
  switch (code) {
    case 'free':
      return 'basic';
    case 'basic':
      return 'standard';
    case 'standard':
      return 'professional';
    case 'professional':
    case 'enterprise':
      return 'enterprise';
  }
}

export function assertDestinationSlot(plan: EffectivePlan, currentCount: number): void {
  if (currentCount >= plan.maxDestinations) {
    throw new PlanLimitError(
      `Your ${plan.name} plan allows up to ${plan.maxDestinations} connected destinations.`,
      nextPlanFor(plan.code),
      'DESTINATION_LIMIT'
    );
  }
}

export function assertDestinationsPerStream(plan: EffectivePlan, selectedCount: number): void {
  if (selectedCount > plan.maxDestinations) {
    throw new PlanLimitError(
      `Your ${plan.name} plan allows up to ${plan.maxDestinations} destinations per stream.`,
      nextPlanFor(plan.code),
      'STREAM_DESTINATION_LIMIT'
    );
  }
}

export function assertStorageQuota(
  plan: EffectivePlan,
  usedBytes: number,
  incomingBytes: number
): void {
  if (usedBytes + incomingBytes > plan.storageBytes) {
    throw new PlanLimitError(
      `Not enough storage on your ${plan.name} plan.`,
      nextPlanFor(plan.code),
      'STORAGE_LIMIT'
    );
  }
}

export function assertScheduleAllowed(
  plan: EffectivePlan,
  opts: {
    activeScheduledCount: number;
    scheduledAt: Date;
    now?: Date;
    durationSeconds?: number | null;
  }
): void {
  const now = opts.now ?? new Date();
  if (plan.scheduledCap !== null && opts.activeScheduledCount >= plan.scheduledCap) {
    throw new PlanLimitError(
      `Your ${plan.name} plan allows up to ${plan.scheduledCap} scheduled streams at a time.`,
      nextPlanFor(plan.code),
      'SCHEDULED_CAP'
    );
  }

  const maxAheadMs = plan.scheduleAheadDays * 24 * 60 * 60 * 1000;
  if (opts.scheduledAt.getTime() - now.getTime() > maxAheadMs) {
    throw new PlanLimitError(
      `Streams can be scheduled up to ${plan.scheduleAheadDays} days in advance.`,
      nextPlanFor(plan.code),
      'SCHEDULE_AHEAD_LIMIT'
    );
  }

  if (
    opts.durationSeconds !== undefined &&
    opts.durationSeconds !== null &&
    opts.durationSeconds > plan.prerecordedMaxSeconds
  ) {
    const mins = Math.round(plan.prerecordedMaxSeconds / 60);
    throw new PlanLimitError(
      `Your ${plan.name} plan supports pre-recorded videos up to ${mins} minutes.`,
      nextPlanFor(plan.code),
      'DURATION_LIMIT'
    );
  }
}

export type IngestProtocol = 'rtmp' | 'rtmps' | 'srt' | 'whip';

export function normalizeMediaProtocol(raw: string): IngestProtocol | null {
  const lower = raw.trim().toLowerCase();
  if (lower === 'rtmp') return 'rtmp';
  if (lower === 'rtmps') return 'rtmps';
  if (lower === 'srt') return 'srt';
  if (lower === 'whip' || lower === 'webrtc') return 'whip';
  return null;
}

export function assertStreamKeySlot(plan: EffectivePlan, currentPrimaryKeyCount: number): void {
  if (currentPrimaryKeyCount >= plan.streamKeys) {
    throw new PlanLimitError(
      `Your ${plan.name} plan allows up to ${plan.streamKeys} stream key${plan.streamKeys === 1 ? '' : 's'}.`,
      nextPlanFor(plan.code),
      'STREAM_KEY_LIMIT'
    );
  }
}

export function assertIngestProtocolAllowed(
  plan: EffectivePlan,
  rawProtocol: string
): IngestProtocol {
  const protocol = normalizeMediaProtocol(rawProtocol);
  if (!protocol) {
    throw new ForbiddenError(`Unsupported ingest protocol: ${rawProtocol}`);
  }
  if (!plan.allowedIngest.includes(protocol)) {
    throw new PlanLimitError(
      `${protocol.toUpperCase()} ingest is not available on the ${plan.name} plan.`,
      nextPlanFor(plan.code),
      'PROTOCOL_NOT_ALLOWED'
    );
  }
  return protocol;
}

export function assertBandwidthAvailable(
  plan: EffectivePlan,
  currentMonthEgressBytes: number
): void {
  if (currentMonthEgressBytes >= plan.bandwidthBytesMonth) {
    throw new PlanLimitError(
      `Monthly bandwidth cap reached on the ${plan.name} plan.`,
      nextPlanFor(plan.code),
      'BANDWIDTH_LIMIT'
    );
  }
}

export function assertSeatSlot(plan: EffectivePlan, usedAndPendingSeats: number): void {
  if (usedAndPendingSeats >= plan.seats) {
    throw new PlanLimitError(
      `Your ${plan.name} plan includes ${plan.seats} seat${plan.seats === 1 ? '' : 's'}.`,
      plan.code === 'free' || plan.code === 'basic' ? 'standard' : nextPlanFor(plan.code),
      'SEAT_LIMIT'
    );
  }
}

export function assertFeatureEnabled(
  plan: EffectivePlan,
  feature: string,
  requiredPlan: PlanCode,
  label: string
): void {
  if (!plan.features.includes(feature)) {
    throw new PlanLimitError(
      `${label} requires the ${requiredPlan[0]?.toUpperCase()}${requiredPlan.slice(1)} plan or higher.`,
      requiredPlan,
      'FEATURE_LOCKED'
    );
  }
}

export function generateRecurringDates(
  firstAt: Date,
  everyN: number,
  unit: 'day' | 'week',
  occurrences: number
): Date[] {
  const stepDays = unit === 'week' ? everyN * 7 : everyN;
  const out: Date[] = [];
  for (let i = 0; i < occurrences; i++) {
    out.push(new Date(firstAt.getTime() + i * stepDays * 24 * 60 * 60 * 1000));
  }
  return out;
}


