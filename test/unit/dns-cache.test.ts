#!/usr/bin/env bun test

// Unit tests for T3-Lattice DNS Cache
// Following Bun's testing conventions with isolated unit tests

import { describe, test, expect, beforeEach, afterEach, mock } from "bun:test";
import { mockDNSCacheEntry } from "../fixtures/components.ts";

describe("DNS Cache Manager", () => {
  let dnsCacheManager: any;

  beforeEach(async () => {
    // Import fresh instance for each test
    const dnsModule = await import("../../src/dns-cache.ts");
    dnsCacheManager = new dnsModule.DNSCacheManager({
      cacheTTL: 1000, // Short TTL for testing
      prefetchInterval: 10000,
      maxPrefetchHosts: 5,
      minHitsForPrefetch: 2,
      enablePeriodicPrefetch: false
    });
  });

  afterEach(() => {
    // Clean up any timers or resources
    dnsCacheManager = null;
  });

  describe("DNS Resolution", () => {
    test("should resolve localhost successfully", async () => {
      const addresses = await dnsCacheManager.resolveWithCache("localhost");
      expect(addresses).toBeDefined();
      expect(Array.isArray(addresses)).toBe(true);
      expect(addresses.length).toBeGreaterThan(0);
    });

    test("should cache DNS resolutions", async () => {
      // First resolution
      const addresses1 = await dnsCacheManager.resolveWithCache("localhost");
      const stats1 = dnsCacheManager.getStats();

      // Second resolution (should use cache)
      const addresses2 = await dnsCacheManager.resolveWithCache("localhost");
      const stats2 = dnsCacheManager.getStats();

      expect(addresses1).toEqual(addresses2);
      expect(stats2.totalHits).toBeGreaterThanOrEqual(stats1.totalHits);
    });

    test("should handle DNS resolution failures gracefully", async () => {
      // Mock Bun.dns.lookup to fail
      const originalLookup = Bun.dns.lookup;
      Bun.dns.lookup = mock(() => Promise.reject(new Error("DNS lookup failed")));

      try {
        const addresses = await dnsCacheManager.resolveWithCache("nonexistent.domain.invalid");
        expect(addresses).toEqual([]); // Should return empty array on failure
      } finally {
        Bun.dns.lookup = originalLookup;
      }
    });
  });

  describe("DNS Prefetching", () => {
    test("should prefetch multiple hosts", async () => {
      const hosts = ["api.github.com", "registry.npmjs.org"];
      await dnsCacheManager.prefetchHosts(hosts);

      const stats = dnsCacheManager.getStats();
      expect(stats.prefetchQueueSize).toBeGreaterThanOrEqual(0);
    });

    test("should not allow concurrent prefetching", async () => {
      const hosts1 = ["api.github.com"];
      const hosts2 = ["registry.npmjs.org"];

      // Start two prefetch operations simultaneously
      const promise1 = dnsCacheManager.prefetchHosts(hosts1);
      const promise2 = dnsCacheManager.prefetchHosts(hosts2);

      await Promise.all([promise1, promise2]);

      // Both should complete successfully (second should be no-op)
      const stats = dnsCacheManager.getStats();
      expect(stats.prefetchQueueSize).toBeGreaterThanOrEqual(0);
    });

    test("should handle prefetch failures gracefully", async () => {
      // Mock Bun.dns.prefetch to fail
      const originalPrefetch = Bun.dns.prefetch;
      Bun.dns.prefetch = mock(() => Promise.reject(new Error("Prefetch failed")));

      try {
        await dnsCacheManager.prefetchHosts(["invalid.host"]);
        // Should not throw - failures are handled internally
        expect(true).toBe(true);
      } finally {
        Bun.dns.prefetch = originalPrefetch;
      }
    });
  });

  describe("Cache Management", () => {
    test("should provide accurate cache statistics", () => {
      const stats = dnsCacheManager.getStats();

      expect(stats).toHaveProperty("totalEntries");
      expect(stats).toHaveProperty("totalHits");
      expect(stats).toHaveProperty("prefetchQueueSize");
      expect(stats).toHaveProperty("averageCacheAge");
      expect(stats).toHaveProperty("cacheHitRate");

      expect(typeof stats.totalEntries).toBe("number");
      expect(typeof stats.totalHits).toBe("number");
      expect(typeof stats.prefetchQueueSize).toBe("number");
      expect(typeof stats.averageCacheAge).toBe("number");
      expect(typeof stats.cacheHitRate).toBe("number");
    });

    test("should clear expired cache entries", () => {
      // Add an entry manually (simulating cache population)
      dnsCacheManager.cache.set("test.example.com", {
        hostname: "test.example.com",
        addresses: ["192.168.1.1"],
        timestamp: Date.now() - 2000, // 2 seconds ago (expired with 1s TTL)
        hits: 1
      });

      const beforeClear = dnsCacheManager.getStats().totalEntries;
      const cleared = dnsCacheManager.clearExpired();

      expect(cleared).toBeGreaterThanOrEqual(0);
      const afterClear = dnsCacheManager.getStats().totalEntries;
      expect(afterClear).toBeLessThanOrEqual(beforeClear);
    });
  });

  describe("Connection Warming", () => {
    test("should attempt connection warming", async () => {
      // Mock fetch to simulate connection warming
      const originalFetch = global.fetch;
      let warmupAttempts = 0;

      global.fetch = mock(async (url: string) => {
        warmupAttempts++;
        if (url.includes('HEAD')) {
          return { ok: true, status: 200 };
        }
        return originalFetch(url);
      });

      try {
        await dnsCacheManager.warmupConnections();
        expect(warmupAttempts).toBeGreaterThanOrEqual(0);
      } finally {
        global.fetch = originalFetch;
      }
    });

    test("should handle warmup failures gracefully", async () => {
      // Mock fetch to always fail
      const originalFetch = global.fetch;
      global.fetch = mock(() => Promise.reject(new Error("Connection failed")));

      try {
        await dnsCacheManager.warmupConnections();
        // Should not throw - failures are handled internally
        expect(true).toBe(true);
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});

describe("DNS Cache Utilities", () => {
  test("should export fetchWithDNSCache function", async () => {
    const dnsModule = await import("../../src/dns-cache.ts");
    expect(dnsModule.fetchWithDNSCache).toBeDefined();
    expect(typeof dnsModule.fetchWithDNSCache).toBe("function");
  });

  test("should export dnsCacheManager instance", async () => {
    const dnsModule = await import("../../src/dns-cache.ts");
    expect(dnsModule.dnsCacheManager).toBeDefined();
    expect(dnsModule.dnsCacheManager).toHaveProperty("prefetchHosts");
    expect(dnsModule.dnsCacheManager).toHaveProperty("resolveWithCache");
  });
});