#!/usr/bin/env bun test

// T3-Lattice Registry Test Suite
// Comprehensive testing with Bun.test

import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import config from "../../config.toml" with { type: "toml" };

// Dynamic imports for core module
let core: any;
beforeAll(async () => {
  core = await import("../../src/core.ts");
});

describe("T3-Lattice Registry Core", () => {
  test("should have correct total components", () => {
    expect(core.COMPONENTS.length).toBe(24);
  });

  test("should match config component count", () => {
    expect(core.COMPONENTS.length).toBe(config.components.total);
  });

  test("should have all required views", () => {
    expect(core.VIEWS).toHaveProperty("overview");
    expect(core.VIEWS).toHaveProperty("detail");
    expect(core.VIEWS).toHaveProperty("expert");
  });

  test("should return correct view components", () => {
    const overview = core.getViewComponents("overview");
    const detail = core.getViewComponents("detail");
    const expert = core.getViewComponents("expert");

    expect(overview.length).toBe(4); // overview view
    expect(detail.length).toBe(12); // detail view
    expect(expert.length).toBe(24); // all components
  });

  test("should have valid component structure", () => {
    core.COMPONENTS.forEach((component: any) => {
      expect(component).toHaveProperty("id");
      expect(component).toHaveProperty("name");
      expect(component).toHaveProperty("description");
      expect(component).toHaveProperty("category");
      expect(component).toHaveProperty("status");
      expect(component).toHaveProperty("color");
      expect(component).toHaveProperty("slot");
      expect(component).toHaveProperty("pattern");
      expect(component).toHaveProperty("bunVersion");
    });
  });

  test("should have valid color objects", () => {
    core.COMPONENTS.forEach((component: any) => {
      expect(component.color).toHaveProperty("hex");
      expect(component.color.hex).toMatch(/^#[0-9a-f]{6}$/i);
    });
  });

  test("should have valid status values", () => {
    const validStatuses = ["stable", "beta", "experimental"];
    core.COMPONENTS.forEach((component: any) => {
      expect(validStatuses).toContain(component.status);
    });
  });

  test("should render ASCII graph", () => {
    const graph = core.renderGraphASCII();
    expect(typeof graph).toBe("string");
    expect(graph.length).toBeGreaterThan(0);
    expect(graph).toContain("├─"); // Should have box drawing characters
  });

  test("should get correct view configurations", () => {
    const overviewConfig = core.getViewConfig("overview");
    const detailConfig = core.getViewConfig("detail");
    const expertConfig = core.getViewConfig("expert");

    expect(overviewConfig?.description).toContain("Core components");
    expect(detailConfig?.description).toContain("Extended components");
    expect(expertConfig?.description).toContain("All components");
  });
});

describe("TOML Configuration", () => {
  test("should load config correctly", () => {
    expect(config).toHaveProperty("version");
    expect(config).toHaveProperty("name");
    expect(config).toHaveProperty("server");
    expect(config).toHaveProperty("registry");
    expect(config).toHaveProperty("components");
    expect(config).toHaveProperty("views");
    expect(config).toHaveProperty("colors");
    expect(config).toHaveProperty("monitoring");
    expect(config).toHaveProperty("prefetch");
  });

  test("should have correct version", () => {
    expect(config.version).toBe("3.3.0");
  });

  test("should have server configuration", () => {
    expect(config.server.port).toBe(8080);
    expect(config.server.host).toBe("localhost");
    expect(config.server.cors).toBe(true);
    expect(config.server.timeout).toBe(30000);
  });

  test("should have component statistics", () => {
    expect(config.components.total).toBe(24);
    expect(config.components.categories).toBe(17);
    expect(config.components.stable).toBe(21);
    expect(config.components.beta).toBe(2);
    expect(config.components.experimental).toBe(1);
  });

  test("should have prefetch configuration", () => {
    expect(config.prefetch.dns_enabled).toBe(true);
    expect(config.prefetch.db_enabled).toBe(true);
    expect(config.prefetch.dns_hosts).toBeArray();
    expect(config.prefetch.db_connections).toBeArray();
    expect(config.prefetch.dns_hosts.length).toBe(4);
    expect(config.prefetch.db_connections.length).toBe(3);
  });

  test("should have color configuration", () => {
    expect(config.colors.primary).toBe("#6366f1");
    expect(config.colors.secondary).toBe("#06b6d4");
    expect(config.colors.accent).toBe("#f59e0b");
    expect(config.colors.success).toBe("#10b981");
  });
});

describe("Web Dashboard Server", () => {
  test("should export dashboard functions", async () => {
    const dashboard = await import("../../web/dashboard-server.ts");
    expect(typeof dashboard.generateDashboardHTML).toBe("function");
    expect(typeof dashboard.startDashboard).toBe("function");
  });

  test("should generate valid HTML", async () => {
    const { generateDashboardHTML } = await import("../../web/dashboard-server.ts");
    const html = generateDashboardHTML("overview");

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain(config.name);
    expect(html).toContain(config.version);
    expect(html).toContain("T3-Lattice");
  });

  // Note: Full server integration tests would require mocking Bun.serve
  // For now, we're testing the logic that would be used by the server
});

describe("CLI Integration", () => {
  test("should import CLI modules successfully", async () => {
    // Test that CLI modules can be imported without errors
    await expect(import("../../cli/t3.ts")).resolves.toBeDefined();
    await expect(import("../../cli/lattice-cli.ts")).resolves.toBeDefined();
    await expect(import("../../cli/simple-cli.ts")).resolves.toBeDefined();
  });
});

describe("Performance Benchmarks", () => {
  test("should handle component filtering efficiently", () => {
    const startTime = performance.now();

    // Simulate multiple view operations
    for (let i = 0; i < 100; i++) {
      core.getViewComponents("overview");
      core.getViewComponents("detail");
      core.getViewComponents("expert");
    }

    const endTime = performance.now();
    const duration = endTime - startTime;

    // Should complete in less than 100ms for 300 operations
    expect(duration).toBeLessThan(100);
  });

  test("should render graph efficiently", () => {
    const startTime = performance.now();

    for (let i = 0; i < 100; i++) {
      core.renderGraphASCII();
    }

    const endTime = performance.now();
    const duration = endTime - startTime;

    // Should complete in less than 200ms for 100 renders
    expect(duration).toBeLessThan(200);
  });
});

// Run benchmarks if requested
if (process.env.BENCHMARK === "true") {
  describe("Extended Benchmarks", () => {
    test("component operations benchmark", () => {
      console.log("\n🏃 Running Component Operations Benchmark");
      const operations = 10000;
      const startTime = performance.now();

      for (let i = 0; i < operations; i++) {
        const components = core.getViewComponents("expert");
        components.forEach((comp: any) => comp.name + comp.category);
      }

      const endTime = performance.now();
      const duration = endTime - startTime;
      const opsPerSecond = (operations / (endTime - startTime)) * 1000;

      console.log(`✅ ${operations.toLocaleString()} operations in ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`🚀 ${(opsPerSecond / 1000).toFixed(2)}K ops/sec`);

      expect(opsPerSecond).toBeGreaterThan(1000); // At least 1K ops/sec
    });
  });
}