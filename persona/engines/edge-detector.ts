#!/usr/bin/env bun

// Edge Detection Engine - T3-Lattice Components #22 (Env Exp) & #12 (URLPattern)
// Combines fractal dimension and Hurst analysis to detect betting edges

import { computeFractalDimension } from './fractal-dimension.ts';
import { computeHurstExponent } from './hurst-exponent.ts';
import { FD_THRESHOLDS, GLYPH_PATTERNS, PERSONA_CONFIG } from '../persona-config.ts';

export interface MarketFeed {
  marketId: string;
  homeTeam: string;
  awayTeam: string;
  sport: string;
  oddsTrajectory: Float64Array;
  volumeProfile: Float64Array;
  publicBettingPercent: number;
  timestamp: number;
}

export interface LatticeEdge {
  id: string;
  market: string;
  fd: number;
  hurst: number;
  glyph: string;
  edge: string;
  confidence: number;
  requiresReview: boolean;
  quantumLogId: string;
  timestamp: number;
  computationMs: number;
}

export async function detectHiddenEdge(
  feed: MarketFeed,
  historicalContext?: Float64Array
): Promise<LatticeEdge | null> {
  const start = performance.now();

  try {
    // Parallel computation of FD and Hurst for performance
    const [fdResult, hurstResult] = await Promise.all([
      computeFractalDimension(feed.oddsTrajectory, {
        method: "box_counting",
        resolution: 1000
      }),
      computeHurstExponent(feed.oddsTrajectory)
    ]);

    // Black swan detection and alerting
    if (fdResult.value > FD_THRESHOLDS.blackSwan) {
      await triggerBlackSwanAlert(feed, fdResult);
    }

    // Calculate overall edge confidence
    const edgeConfidence = calculateEdgeConfidence(
      fdResult,
      hurstResult,
      feed.publicBettingPercent
    );

    // Only return edges above confidence threshold
    if (edgeConfidence < PERSONA_CONFIG.benchmarks.edgeDetectionAccuracy) {
      return null;
    }

    // Extract the specific edge recommendation
    const edge = extractEdgeRecommendation(fdResult, hurstResult, feed);

    // Create quantum audit trail
    const quantumLogId = await createQuantumAuditLog({
      type: "EDGE_DETECTED",
      market: feed.marketId,
      fd: fdResult.value,
      hurst: hurstResult.value,
      glyph: fdResult.glyph,
      confidence: edgeConfidence,
      timestamp: Date.now()
    });

    const computationMs = performance.now() - start;

    return {
      id: Bun.randomUUIDv7(),
      market: feed.marketId,
      fd: fdResult.value,
      hurst: hurstResult.value,
      glyph: fdResult.glyph,
      edge: edge,
      confidence: edgeConfidence,
      requiresReview: fdResult.value > FD_THRESHOLDS.blackSwan,
      quantumLogId,
      timestamp: Date.now(),
      computationMs
    };

  } catch (error) {
    console.error(`Edge detection failed for market ${feed.marketId}:`, error);
    return null;
  }
}

function calculateEdgeConfidence(
  fd: { value: number; confidence: number },
  hurst: { value: number; confidence: number },
  publicBettingPercent: number
): number {
  // Base confidence from FD analysis
  const fdConfidence = fd.value < FD_THRESHOLDS.persistent ?
    (1 - Math.abs(fd.value - FD_THRESHOLDS.persistent) / 2) : 0.7;

  // Hurst adjustment for trend persistence
  const hurstAdjustment = Math.abs(hurst.value - 0.6) < 0.2 ? 0.1 : -0.1;

  // Public betting contrarian edge
  // Extreme public positioning often indicates edge opportunities
  const publicEdge = publicBettingPercent > 0.75 || publicBettingPercent < 0.25 ? 0.08 : 0;

  // Data quality adjustment
  const qualityMultiplier = (fd.confidence + hurst.confidence) / 2;

  const rawConfidence = Math.min(1.0, fdConfidence + hurstAdjustment + publicEdge);
  return rawConfidence * qualityMultiplier;
}

function extractEdgeRecommendation(
  fd: { glyph: string; value: number },
  hurst: { value: number },
  feed: MarketFeed
): string {
  const patterns: Record<string, (feed: MarketFeed) => string> = {
    "▵⟂⥂": (feed) => `Fade public on ${feed.awayTeam} +4.5 - structural drift detected`,
    "⥂⟂(▵⟜⟳)": (feed) => `Back over total in chaotic market - volatility spike opportunity`,
    "⟳⟲⟜(▵⊗⥂)": (feed) => `Black swan reversal detected - fade sharp money on ${feed.homeTeam}`,
    "(▵⊗⥂)⟂⟳": (feed) => `Arbitrage opportunity: line movement imminent on ${feed.marketId}`,
    "⊟": (feed) => `Mean reversion entry - expect bounce back to ${feed.sport} average`
  };

  const patternFn = patterns[fd.glyph as keyof typeof patterns];
  if (patternFn) {
    return patternFn(feed);
  }

  // Fallback analysis based on FD and Hurst values
  if (fd.value > FD_THRESHOLDS.persistent && hurst.value > 0.6) {
    return `Strong trending market - follow momentum on ${feed.homeTeam}`;
  } else if (fd.value < FD_THRESHOLDS.meanReversion && hurst.value < 0.4) {
    return `Anti-persistent market - expect reversals on ${feed.awayTeam}`;
  } else {
    return `Custom edge analysis required for ${feed.marketId}`;
  }
}

async function triggerBlackSwanAlert(
  feed: MarketFeed,
  fd: { value: number; glyph: string }
): Promise<void> {
  console.warn(`🚨 BLACK SWAN ALERT: Market ${feed.marketId} exceeded FD threshold ${FD_THRESHOLDS.blackSwan}`);

  // Send PTY notification (Component #13)
  await sendPTYNotification({
    type: "BLACK_SWAN_DETECTED",
    market: feed.marketId,
    fd: fd.value,
    glyph: fd.glyph,
    threshold: FD_THRESHOLDS.blackSwan,
    timestamp: Date.now(),
    requiresReview: true
  });

  // Create quantum audit entry (Component #24)
  await createQuantumAuditLog({
    type: "BLACK_SWAN_ALERT",
    market: feed.marketId,
    fd: fd.value,
    glyph: fd.glyph,
    persona: PERSONA_CONFIG.personaId,
    severity: "HIGH"
  });
}

async function sendPTYNotification(message: Record<string, unknown>): Promise<void> {
  // This would integrate with Component #13 (PTY Terminal)
  // For now, simulate the notification
  console.log(`📟 PTY Notification sent: ${JSON.stringify(message, null, 2)}`);
}

async function createQuantumAuditLog(data: Record<string, unknown>): Promise<string> {
  const entryId = `qle_${Bun.randomUUIDv7().replace(/-/g, "").slice(0, 16)}`;

  // This would integrate with Component #24 (Versioning)
  // For now, simulate the audit logging
  console.log(`🔐 Quantum Audit: ${entryId} - ${data.type}`);

  return entryId;
}

// Batch edge detection for multiple markets
export async function detectEdgesBatch(
  feeds: MarketFeed[],
  concurrency: number = 3
): Promise<LatticeEdge[]> {
  const results: LatticeEdge[] = [];
  const semaphore = new Semaphore(concurrency);

  const promises = feeds.map(async (feed) => {
    await semaphore.acquire();
    try {
      const edge = await detectHiddenEdge(feed);
      if (edge) results.push(edge);
    } finally {
      semaphore.release();
    }
  });

  await Promise.allSettled(promises);
  return results.sort((a, b) => b.confidence - a.confidence); // Sort by confidence
}

// Semaphore for concurrency control
class Semaphore {
  private permits: number;
  private waitQueue: (() => void)[] = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return;
    }

    return new Promise((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  release(): void {
    this.permits++;
    if (this.waitQueue.length > 0) {
      const resolve = this.waitQueue.shift()!;
      this.permits--;
      resolve();
    }
  }
}

// Performance benchmark for edge detection
export async function benchmarkEdgeDetection(
  iterations: number = 20
): Promise<{ averageMs: number; p99Ms: number; throughput: number }> {
  const testFeed: MarketFeed = {
    marketId: "BENCHMARK@TEST",
    homeTeam: "HOME",
    awayTeam: "AWAY",
    sport: "NBA",
    oddsTrajectory: new Float64Array(1000).map(() => Math.random() * 10 + 100),
    volumeProfile: new Float64Array(100),
    publicBettingPercent: 0.65,
    timestamp: Date.now()
  };

  const timings: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    await detectHiddenEdge(testFeed);
    const duration = performance.now() - start;
    timings.push(duration);
  }

  timings.sort((a, b) => a - b);

  return {
    averageMs: timings.reduce((a, b) => a + b) / timings.length,
    p99Ms: timings[Math.floor(timings.length * 0.99)],
    throughput: 1000 / (timings.reduce((a, b) => a + b) / timings.length)
  };
}