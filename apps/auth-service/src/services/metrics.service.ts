// ============================================
// アプリ内メトリクスサービス（依存なし・無料）
// ============================================

type DurationBucket = 'lt_50ms' | 'lt_100ms' | 'lt_250ms' | 'lt_500ms' | 'lt_1000ms' | 'gte_1000ms';

export interface MetricsSnapshot {
  startedAt: string;
  uptimeSec: number;
  requestsTotal: number;
  requestsByStatus: Record<string, number>;
  requestDurationBuckets: Record<DurationBucket, number>;
  lastMinuteRps: number;
  process: {
    pid: number;
    memoryRssBytes: number;
    memoryHeapUsedBytes: number;
    cpuUserMicros?: number;
    cpuSystemMicros?: number;
  };
}

export class MetricsService {
  private static instance: MetricsService | null = null;

  private readonly startedAt: number;
  private requestsTotal: number;
  private requestsByStatus: Map<number, number>;
  private requestDurationBuckets: Record<DurationBucket, number>;
  private recentRequestTimestamps: number[]; // 過去60秒のリクエスト時刻

  private constructor() {
    this.startedAt = Date.now();
    this.requestsTotal = 0;
    this.requestsByStatus = new Map<number, number>();
    this.requestDurationBuckets = {
      lt_50ms: 0,
      lt_100ms: 0,
      lt_250ms: 0,
      lt_500ms: 0,
      lt_1000ms: 0,
      gte_1000ms: 0
    };
    this.recentRequestTimestamps = [];
  }

  static getInstance(): MetricsService {
    if (!MetricsService.instance) {
      MetricsService.instance = new MetricsService();
    }
    return MetricsService.instance;
  }

  recordRequest(statusCode: number, durationMs: number): void {
    this.requestsTotal += 1;
    this.requestsByStatus.set(statusCode, (this.requestsByStatus.get(statusCode) || 0) + 1);

    // duration buckets
    if (durationMs < 50) this.requestDurationBuckets.lt_50ms += 1;
    else if (durationMs < 100) this.requestDurationBuckets.lt_100ms += 1;
    else if (durationMs < 250) this.requestDurationBuckets.lt_250ms += 1;
    else if (durationMs < 500) this.requestDurationBuckets.lt_500ms += 1;
    else if (durationMs < 1000) this.requestDurationBuckets.lt_1000ms += 1;
    else this.requestDurationBuckets.gte_1000ms += 1;

    // last-minute RPS 計算用にタイムスタンプ記録
    const now = Date.now();
    this.recentRequestTimestamps.push(now);
    this.compactOldTimestamps(now);
  }

  private compactOldTimestamps(now: number): void {
    const cutoff = now - 60_000; // 60秒
    // 古い要素を前方から削除
    let idx = 0;
    while (idx < this.recentRequestTimestamps.length && this.recentRequestTimestamps[idx] < cutoff) {
      idx++;
    }
    if (idx > 0) {
      this.recentRequestTimestamps.splice(0, idx);
    }
  }

  getSnapshot(): MetricsSnapshot {
    const now = Date.now();
    this.compactOldTimestamps(now);

    const mem = process.memoryUsage();
    const cpu = process.cpuUsage();

    const requestsByStatusObj: Record<string, number> = {};
    for (const [code, count] of this.requestsByStatus.entries()) {
      requestsByStatusObj[code.toString()] = count;
    }

    return {
      startedAt: new Date(this.startedAt).toISOString(),
      uptimeSec: Math.round((now - this.startedAt) / 1000),
      requestsTotal: this.requestsTotal,
      requestsByStatus: requestsByStatusObj,
      requestDurationBuckets: { ...this.requestDurationBuckets },
      lastMinuteRps: Number((this.recentRequestTimestamps.length / 60).toFixed(2)),
      process: {
        pid: process.pid,
        memoryRssBytes: mem.rss,
        memoryHeapUsedBytes: mem.heapUsed,
        cpuUserMicros: cpu.user,
        cpuSystemMicros: cpu.system
      }
    };
  }
}

export const metricsService = MetricsService.getInstance();






