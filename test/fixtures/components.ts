// Test fixtures for component registry
// Following Bun's testing conventions

export const mockComponents = [
  {
    id: 1,
    name: "Test Component",
    category: "Test",
    status: "stable" as const,
    color: { name: "blue", hex: "#1f77b4" },
    slot: "/slots/test",
    pattern: "test/**/*",
    method: "GET",
    bunVersion: ">=1.0.0",
    groups: ["test"],
    views: ["overview", "detail", "expert"],
    endpoint: "/v3.3/test",
    fullUrl: "https://api.example.com/@scoped/lattice-registry/v3.3/test",
    description: "Test component for unit testing"
  },
  {
    id: 2,
    name: "Mock Component",
    category: "Mock",
    status: "beta" as const,
    color: { name: "green", hex: "#2ca02c" },
    slot: "/slots/mock",
    pattern: "mock/**/*",
    method: "POST",
    bunVersion: ">=1.0.0",
    groups: ["mock"],
    views: ["detail", "expert"],
    endpoint: "/v3.3/mock",
    fullUrl: "https://api.example.com/@scoped/lattice-registry/v3.3/mock",
    description: "Mock component for integration testing"
  }
];

export const mockViews = {
  overview: {
    name: "Overview",
    description: "Core components essential for basic operation",
    componentIds: [1]
  },
  detail: {
    name: "Detail",
    description: "Extended components for full functionality",
    componentIds: [1, 2]
  },
  expert: {
    name: "Expert",
    description: "All components including advanced features",
    componentIds: [1, 2]
  }
};

export const mockConfig = {
  server: {
    port: 8080,
    host: "localhost",
    cors: true
  },
  registry: {
    base_url: "https://api.example.com",
    scope: "@scoped/lattice-registry",
    cache_enabled: true,
    cache_max_age: 3600
  },
  components: {
    total: 2,
    categories: 2,
    stable: 1,
    beta: 1,
    experimental: 0
  },
  prefetch: {
    dns_enabled: true,
    db_enabled: false,
    dns_hosts: ["api.github.com", "registry.npmjs.org"],
    db_connections: []
  }
};

// HTTP response mocks
export const mockFetchResponse = (data: any, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(data),
  text: () => Promise.resolve(JSON.stringify(data)),
  headers: new Map([
    ['content-type', 'application/json'],
    ['x-lattice-request-id', 'test-request-id']
  ])
});

// DNS cache mocks
export const mockDNSCacheEntry = {
  hostname: "api.example.com",
  addresses: ["192.168.1.1", "192.168.1.2"],
  timestamp: Date.now(),
  hits: 5
};

// WebSocket message mocks
export const mockWebSocketPayload = {
  type: "component_update",
  componentId: 1,
  timestamp: Date.now(),
  data: { status: "updated" }
};

// Error mocks
export const mockNetworkError = new Error("Network connection failed");
export const mockTimeoutError = new Error("Request timeout");

// Performance benchmark mocks
export const mockBenchmarkResult = {
  averageMs: 12.5,
  p99Ms: 15.2,
  throughput: 80,
  iterations: 100
};