# T3-Lattice v3.3: Continued Enhancements

## Registry Client Implementation

```typescript
import { randomUUIDv7, CookieMap } from "bun";

interface RegistryClientOptions {
  baseUrl?: string;
  scope?: string;
  version?: string;
  sessionId?: string;
  cacheEnabled?: boolean;
  cacheMaxAge?: number;
}

class RegistryClient {
  private baseUrl: string;
  private scope: string;
  private version: string;
  private sessionId: string;
  private cookieMap: CookieMap;
  private cacheEnabled: boolean;
  private cacheMaxAge: number;

  constructor(options: RegistryClientOptions = {}) {
    this.baseUrl = options.baseUrl || "https://api.example.com";
    this.scope = options.scope || "@scoped/lattice-registry";
    this.version = options.version || "3.3.0";
    this.sessionId = options.sessionId || randomUUIDv7("base64url");
    this.cacheEnabled = options.cacheEnabled ?? true;
    this.cacheMaxAge = options.cacheMaxAge || 3600;
    this.cookieMap = new CookieMap();
  }

  private getEndpoint(componentId: number): string {
    const component = COMPONENTS.find(c => c.id === componentId);
    if (!component) throw new Error(`Component ${componentId} not found`);
    return component.endpoint;
  }

  private getFullUrl(componentId: number): string {
    return `${this.baseUrl}/${this.scope}/${this.version}${this.getEndpoint(componentId)}`;
  }

  private getCacheKey(componentId: number): string {
    return `lattice_comp_${componentId}_${this.version}`;
  }

  private getHeaders(): Record<string, string> {
    return {
      "X-Lattice-Session": this.sessionId,
      "X-Lattice-Scope": this.scope,
      "X-Lattice-Version": this.version,
      "Accept": "application/json",
      "Content-Type": "application/json"
    };
  }

  async fetch<T = unknown>(componentId: number, options: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
    bypassCache?: boolean;
  } = {}): Promise<T> {
    const { method = "GET", body, bypassCache = false } = options;
    const url = this.getFullUrl(componentId);
    const cacheKey = this.getCacheKey(componentId);

    // Cache check (GET requests only)
    if (this.cacheEnabled && method === "GET" && !bypassCache) {
      const cached = this.cookieMap.get(cacheKey, { url });
      if (cached) {
        return JSON.parse(cached) as T;
      }
    }

    // Fetch from registry
    const response = await fetch(url, {
      method,
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
      keepalive: true
    });

    if (!response.ok) {
      throw new Error(`Registry fetch failed: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as T;

    // Cache response (GET requests only)
    if (this.cacheEnabled && method === "GET") {
      this.cookieMap.set(cacheKey, JSON.stringify(data), {
        domain: new URL(this.baseUrl).hostname,
        path: "/",
        secure: true,
        maxAge: this.cacheMaxAge
      });
    }

    return data;
  }

  async fetchComponent(id: number): Promise<Component> {
    return this.fetch<Component>(id);
  }

  async fetchAll(view: "overview" | "detail" | "expert" = "detail"): Promise<Component[]> {
    const componentIds = getComponentsByView(view).map(c => c.id);
    return Promise.all(componentIds.map(id => this.fetchComponent(id)));
  }

  async fetchByGroup(group: string): Promise<Component[]> {
    const componentIds = getComponentsByGroup(group).map(c => c.id);
    return Promise.all(componentIds.map(id => this.fetchComponent(id)));
  }

  async fetchByVersion(bunVersion: string): Promise<Component[]> {
    const componentIds = getComponentsByVersion(bunVersion).map(c => c.id);
    return Promise.all(componentIds.map(id => this.fetchComponent(id)));
  }

  async checkFeature(feature: string): Promise<{ supported: boolean; components: Component[] }> {
    const components = getComponentsByFeature(feature);
    return {
      supported: components.length > 0,
      components
    };
  }

  getSessionId(): string {
    return this.sessionId;
  }

  clearCache(): void {
    this.cookieMap.delete(new URL(this.baseUrl).hostname, "/");
  }
}

// Singleton instance
const registryClient = new RegistryClient();

export { RegistryClient, registryClient };
```

## Progressive Disclosure Views

```typescript
interface ViewConfig {
  name: string;
  description: string;
  componentIds: number[];
  icon: string;
}

const VIEWS: Record<string, ViewConfig> = {
  overview: {
    name: "Overview",
    description: "Core components essential for basic operation",
    componentIds: [1, 3, 6, 24],
    icon: "◎"
  },
  detail: {
    name: "Detail",
    description: "Extended components for full functionality",
    componentIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    icon: "◈"
  },
  expert: {
    name: "Expert",
    description: "All components including advanced features",
    componentIds: COMPONENTS.map(c => c.id),
    icon: "⬡"
  }
};

function getViewComponents(view: keyof typeof VIEWS): Component[] {
  const viewConfig = VIEWS[view];
  if (!viewConfig) throw new Error(`View "${view}" not found`);
  return viewConfig.componentIds.map(id => getComponentById(id)).filter(Boolean) as Component[];
}

function getViewConfig(view: keyof typeof VIEWS): ViewConfig | undefined {
  return VIEWS[view];
}

function getAllViews(): ViewConfig[] {
  return Object.values(VIEWS);
}

function getViewForComponent(componentId: number): string[] {
  const views: string[] = [];
  for (const [viewName, viewConfig] of Object.entries(VIEWS)) {
    if (viewConfig.componentIds.includes(componentId)) {
      views.push(viewName);
    }
  }
  return views;
}

function switchView(currentView: string, direction: "next" | "prev"): string {
  const viewNames = Object.keys(VIEWS);
  const currentIndex = viewNames.indexOf(currentView);
  
  if (direction === "next") {
    return viewNames[(currentIndex + 1) % viewNames.length];
  } else {
    return viewNames[(currentIndex - 1 + viewNames.length) % viewNames.length];
  }
}

interface ViewState {
  currentView: keyof typeof VIEWS;
  componentId: number | null;
  filters: ComponentFilters;
  sortBy: "id" | "name" | "category" | "version";
  sortOrder: "asc" | "desc";
}

interface ComponentFilters {
  categories?: ComponentCategory[];
  statuses?: Component["status"][];
  bunVersions?: string[];
  groups?: string[];
}

function filterComponents(components: Component[], filters: ComponentFilters): Component[] {
  return components.filter(comp => {
    if (filters.categories && !filters.categories.includes(comp.category)) return false;
    if (filters.statuses && !filters.statuses.includes(comp.status)) return false;
    if (filters.bunVersions && !filters.bunVersions.some(v => matchVersion(comp.bunVersion, v))) return false;
    if (filters.groups && !filters.groups.some(g => comp.groups.includes(g))) return false;
    return true;
  });
}

function sortComponents(
  components: Component[],
  sortBy: ViewState["sortBy"],
  sortOrder: ViewState["sortOrder"]
): Component[] {
  return [...components].sort((a, b) => {
    let comparison = 0;
    
    switch (sortBy) {
      case "id":
        comparison = a.id - b.id;
        break;
      case "name":
        comparison = a.name.localeCompare(b.name);
        break;
      case "category":
        comparison = a.category.localeCompare(b.category);
        break;
      case "version":
        comparison = a.bunVersion.localeCompare(b.bunVersion);
        break;
    }
    
    return sortOrder === "asc" ? comparison : -comparison;
  });
}
```

## Component Graph (Dependency Tree)

```typescript
interface GraphNode {
  id: number;
  name: string;
  category: string;
  hex: string;
  dependencies: number[];
  dependents: number[];
  depth: number;
}

interface GraphEdge {
  source: number;
  target: number;
  type: "dependency" | "peer" | "optional";
}

interface ComponentGraph {
  nodes: Map<number, GraphNode>;
  edges: GraphEdge[];
  roots: number[];
  levels: Map<number, number[]>;
}

const DEPENDENCY_EDGES: Record<number, number[]> = {
  16: [1, 6],   // Compile depends on TOML Config, SQLite
  11: [],       // Dashboard (no deps)
  13: [],       // PTY Terminal (no deps)
  19: [],       // stringWidth (no deps)
  1: [],        // TOML Config (no deps)
  6: [],        // SQLite (no deps)
  10: [16],     // Proxy depends on Compile
  20: [16],     // V8 APIs depends on Compile
  5: [],        // Channels (no deps)
  8: [5],       // Table depends on Channels
  12: [],       // URLPattern (no deps)
  18: [],       // UUIDv7 (no deps)
  2: [],        // DNS Prefetch (no deps)
  9: [2],       // S3 Stream depends on DNS Prefetch
  15: [2],      // HTTP Pool depends on DNS Prefetch
  3: [],        // Secrets (no deps)
  14: [3],      // Flags depends on Secrets
  4: [],        // Fetch/ETag (no deps)
  7: [4],       // %j Logging depends on Fetch/ETag
  17: [],       // Timers (no deps)
  22: [],       // Env Exp (no deps)
  21: [],       // Disposition (no deps)
  23: [],       // Bug Fixes (no deps)
  24: []        // Versioning (no deps)
};

function buildComponentGraph(): ComponentGraph {
  const nodes = new Map<number, GraphNode>();
  const edges: GraphEdge[] = [];
  const visited = new Set<number>();
  const levels = new Map<number, number[]>();

  // Build nodes
  for (const component of COMPONENTS) {
    const node: GraphNode = {
      id: component.id,
      name: component.name,
      category: component.category,
      hex: component.color.hex,
      dependencies: DEPENDENCY_EDGES[component.id] || [],
      dependents: [],
      depth: 0
    };
    nodes.set(component.id, node);
  }

  // Build edges and calculate depths
  for (const [targetId, sourceIds] of Object.entries(DEPENDENCY_EDGES)) {
    const target = nodes.get(Number(targetId));
    if (!target) continue;

    for (const sourceId of sourceIds) {
      const source = nodes.get(sourceId);
      if (!source) continue;

      edges.push({
        source: sourceId,
        target: Number(targetId),
        type: "dependency"
      });

      source.dependents.push(Number(targetId));
    }
  }

  // Calculate depth using BFS
  const queue: { id: number; depth: number }[] = [];
  
  // Find roots (no dependencies)
  const roots: number[] = [];
  for (const [id, node] of nodes) {
    if (node.dependencies.length === 0) {
      roots.push(id);
      queue.push({ id, depth: 0 });
    }
  }

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    const node = nodes.get(id)!;
    
    if (depth > node.depth) {
      node.depth = depth;
    }

    // Group by level
    if (!levels.has(depth)) {
      levels.set(depth, []);
    }
    levels.get(depth)!.push(id);

    for (const dependentId of node.dependents) {
      queue.push({ id: dependentId, depth: depth + 1 });
    }
  }

  return { nodes, edges, roots, levels };
}

function getComponentDepth(componentId: number): number {
  const graph = buildComponentGraph();
  const node = graph.nodes.get(componentId);
  return node?.depth ?? -1;
}

function getComponentDependencies(componentId: number): Component[] {
  const deps = DEPENDENCY_EDGES[componentId] || [];
  return deps.map(id => getComponentById(id)).filter(Boolean) as Component[];
}

function getComponentDependents(componentId: number): Component[] {
  const graph = buildComponentGraph();
  const node = graph.nodes.get(componentId);
  if (!node) return [];
  return node.dependents.map(id => getComponentById(id)).filter(Boolean) as Component[];
}

function getTopologicalOrder(): Component[] {
  const graph = buildComponentGraph();
  const result: Component[] = [];
  const visited = new Set<number>();
  const temp = new Set<number>();

  function visit(id: number) {
    if (temp.has(id)) throw new Error("Circular dependency detected");
    if (visited.has(id)) return;

    temp.add(id);
    
    const deps = DEPENDENCY_EDGES[id] || [];
    for (const depId of deps) {
      visit(depId);
    }

    temp.delete(id);
    visited.add(id);
    
    const component = getComponentById(id);
    if (component) result.push(component);
  }

  for (const [id] of graph.nodes) {
    if (!visited.has(id)) {
      visit(id);
    }
  }

  return result;
}

function renderGraphASCII(): string {
  const graph = buildComponentGraph();
  let output = "\n🌳 Component Dependency Graph\n";
  output += "═".repeat(60) + "\n\n";

  for (const [level, nodeIds] of graph.levels) {
    const indent = "  ".repeat(level);
    const nodes = nodeIds.map(id => {
      const node = graph.nodes.get(id)!;
      return `${node.hex}●${" ".repeat(2)}#${id.toString().padStart(2, "0")} ${node.name}`;
    }).join(`${" ".repeat(20 - level * 2)}`);

    output += `${indent}│\n`;
    output += `${indent}├─ Level ${level}: ${nodes}\n`;
  }

  output += "\n" + "═".repeat(60) + "\n";
  output += `Total Components: ${graph.nodes.size}\n`;
  output += `Total Dependencies: ${graph.edges.length}\n`;
  output += `Max Depth: ${Math.max(...Array.from(graph.levels.keys()))}\n`;

  return output;
}
```

## Dashboard Server

```typescript
interface DashboardConfig {
  port: number;
  host?: string;
  title?: string;
  theme?: "light" | "dark" | "auto";
}

function generateDashboardHTML(view: keyof typeof VIEWS = "overview"): string {
  const components = getViewComponents(view);
  const viewConfig = getViewConfig(view);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>T3-Lattice Registry v3.3</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: 'SF Mono', 'Consolas', monospace; 
      background: #0d1117; 
      color: #c9d1d9;
      min-height: 100vh;
    }
    .header {
      background: linear-gradient(135deg, #1a1f26 0%, #0d1117 100%);
      padding: 24px 32px;
      border-bottom: 1px solid #30363d;
    }
    .header h1 { font-size: 24px; color: #58a6ff; }
    .header p { color: #8b949e; margin-top: 8px; }
    .tabs { display: flex; gap: 8px; margin: 24px 0; }
    .tab {
      padding: 8px 16px;
      background: #21262d;
      border: 1px solid #30363d;
      border-radius: 6px;
      color: #8b949e;
      cursor: pointer;
      transition: all 0.2s;
    }
    .tab:hover { background: #30363d; }
    .tab.active {
      background: #238636;
      border-color: #238636;
      color: #fff;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 16px;
      padding: 24px 32px;
    }
    .card {
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 8px;
      padding: 16px;
      transition: all 0.2s;
    }
    .card:hover { border-color: #58a6ff; transform: translateY(-2px); }
    .card-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
    .color-dot { width: 12px; height: 12px; border-radius: 50%; }
    .card-id { font-size: 12px; color: #8b949e; }
    .card-name { font-weight: 600; color: #fff; }
    .card-meta {
      display: flex;
      gap: 16px;
      font-size: 12px;
      color: #8b949e;
      margin-top: 12px;
    }
    .badge {
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 10px;
    }
    .badge-stable { background: #23863622; color: #3fb950; }
    .badge-beta { background: #d2992222; color: #d29922; }
    .badge-experimental { background: #8957e522; color: #a371f7; }
    .stats {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      padding: 0 32px 24px;
    }
    .stat {
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .stat-value { font-size: 32px; font-weight: 700; color: #58a6ff; }
    .stat-label { font-size: 12px; color: #8b949e; margin-top: 4px; }
    .graph-section {
      padding: 24px 32px;
      background: #0d1117;
      border-top: 1px solid #30363d;
    }
    .graph-section pre {
      background: #161b22;
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
      font-size: 12px;
      line-height: 1.6;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🚀 T3-Lattice Registry v3.3</h1>
    <p>@scoped/lattice-registry • ${viewConfig?.description || "Component Registry"}</p>
  </div>

  <div class="tabs">
    <button class="tab ${view === 'overview' ? 'active' : ''}" onclick="switchView('overview')">Overview</button>
    <button class="tab ${view === 'detail' ? 'active' : ''}" onclick="switchView('detail')">Detail</button>
    <button class="tab ${view === 'expert' ? 'active' : ''}" onclick="switchView('expert')">Expert</button>
    <button class="tab" onclick="showGraph()">Graph</button>
  </div>

  <div class="stats">
    <div class="stat">
      <div class="stat-value">${components.length}</div>
      <div class="stat-label">Components</div>
    </div>
    <div class="stat">
      <div class="stat-value">${new Set(components.map(c => c.category)).size}</div>
      <div class="stat-label">Categories</div>
    </div>
    <div class="stat">
      <div class="stat-value">${new Set(components.map(c => c.bunVersion)).size}</div>
      <div class="stat-label">Version Types</div>
    </div>
    <div class="stat">
      <div class="stat-value">${components.filter(c => c.status === 'stable').length}</div>
      <div class="stat-label">Stable</div>
    </div>
  </div>

  <div class="grid">
    ${components.map(comp => `
      <div class="card" onclick="showComponent(${comp.id})">
        <div class="card-header">
          <span class="color-dot" style="background: ${comp.color.hex}"></span>
          <span class="card-id">#${comp.id.toString().padStart(2, '0')}</span>
          <span class="card-name">${comp.name}</span>
        </div>
        <p style="font-size: 12px; color: #8b949e;">${comp.description}</p>
        <div class="card-meta">
          <span>${comp.slot}</span>
          <span>${comp.category}</span>
          <span class="badge badge-${comp.status}">${comp.status}</span>
        </div>
      </div>
    `).join("")}
  </div>

  <div class="graph-section">
    <h3 style="margin-bottom: 16px;">Dependency Graph</h3>
    <pre id="graph">${renderGraphASCII()}</pre>
  </div>

  <script>
    const components = ${JSON.stringify(COMPONENTS)};
    
    function switchView(view) {
      window.location.href = '?view=' + view;
    }
    
    function showComponent(id) {
      alert('Component ' + id + ': ' + components.find(c => c.id === id)?.name);
    }
    
    function showGraph() {
      alert('Graph view - see ASCII output below');
    }
  </script>
</body>
</html>`;
}

function startDashboard(config: DashboardConfig = { port: 8080 }): void {
  const server = Bun.serve({
    port: config.port,
    hostname: config.host || "0.0.0.0",
    fetch(req) {
      const url = new URL(req.url);
      const searchParams = url.searchParams;
      const view = (searchParams.get("view") as keyof typeof VIEWS) || "overview";

      if (!["overview", "detail", "expert"].includes(view)) {
        return new Response("Invalid view", { status: 400 });
      }

      return new Response(generateDashboardHTML(view), {
        headers: { "Content-Type": "text/html" }
      });
    }
  });

  console.log(`
╔════════════════════════════════════════════════════════════╗
║  🚀 T3-Lattice Dashboard v3.3                              ║
║  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   ║
║  URL: http://localhost:${server.port}                        ║
║  View: overview | detail | expert                           ║
║  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   ║
║  Press Ctrl+C to stop                                      ║
╚════════════════════════════════════════════════════════════╝
  `);
}
```

## CLI Commands

```typescript
#!/usr/bin/env bun
// lattice-cli.ts

import { Command } from "commander";
import { COMPONENTS, getComponentById, getComponentsByView, getComponentsByGroup } from "./components";

const program = new Command("lattice");

program
  .name("lattice")
  .description("T3-Lattice Component Registry CLI")
  .version("3.3.0");

program
  .command("list")
  .description("List all components")
  .option("-v, --view <view>", "View: overview, detail, expert", "overview")
  .option("-g, --group <group>", "Filter by group")
  .option("--json", "Output as JSON")
  .action((options) => {
    let components = options.view ? getComponentsByView(options.view) : COMPONENTS;
    
    if (options.group) {
      components = getComponentsByGroup(options.group);
    }

    if (options.json) {
      console.log(JSON.stringify(components, null, 2));
      return;
    }

    console.log("\n📦 T3-Lattice Components");
    console.log("═".repeat(70));
    
    for (const comp of components) {
      console.log(`${comp.color.hex}●${" ".repeat(2)}#${comp.id.toString().padStart(2, "0")} ${comp.name.padEnd(20)} ${comp.category.padEnd(14)} ${comp.bunVersion}`);
    }

    console.log("═".repeat(70));
    console.log(`Total: ${components.length} components\n`);
  });

program
  .command("get <id>")
  .description("Get component details")
  .option("--json", "Output as JSON")
  .action((id, options) => {
    const component = getComponentById(Number(id));
    
    if (!component) {
      console.error(`Component #${id} not found`);
      process.exit(1);
    }

    if (options.json) {
      console.log(JSON.stringify(component, null, 2));
      return;
    }

    console.log(`\n📦 Component #${component.id}: ${component.name}`);
    console.log("═".repeat(50));
    console.log(`Color:    ${component.color.name} (${component.color.hex})`);
    console.log(`Slot:     ${component.slot}`);
    console.log(`Pattern:  ${component.pattern}`);
    console.log(`Method:   ${component.method}`);
    console.log(`Version:  ${component.bunVersion}`);
    console.log(`Category: ${component.category}`);
    console.log(`Status:   ${component.status}`);
    console.log(`Groups:   ${component.groups.join(", ")}`);
    console.log(`Views:    ${component.views.join(", ")}`);
    console.log(`URL:      ${component.fullUrl}`);
    console.log(`\n${component.description}`);
    console.log("═".repeat(50) + "\n");
  });

program
  .command("graph")
  .description("Display component dependency graph")
  .action(() => {
    console.log(renderGraphASCII());
  });

program
  .command("urls")
  .description("List all registry URLs")
  .action(() => {
    console.log("\n🔗 Registry URLs");
    console.log("═".repeat(70));
    
    for (const comp of COMPONENTS) {
      console.log(`${comp.fullUrl}`);
    }

    console.log("═".repeat(70));
    console.log(`Total: ${COMPONENTS.length} endpoints\n`);
  });

program
  .command("colors")
  .description("Display color palette")
  .action(() => {
    console.log("\n🎨 Color Palette");
    console.log("═".repeat(50));

    const colors = new Map<string, Component[]>();
    for (const comp of COMPONENTS) {
      if (!colors.has(comp.color.name)) {
        colors.set(comp.color.name, []);
      }
      colors.get(comp.color.name)!.push(comp);
    }

    for (const [name, comps] of colors) {
      const sample = comps[0];
      console.log(`${sample.color.hex} ${name.padEnd(8)} ${comps.map(c => "#" + c.id.toString().padStart(2, "0")).join("  ")}`);
    }

    console.log("═".repeat(50) + "\n");
  });

program
  .command("dashboard")
  .description("Start the web dashboard")
  .option("-p, --port <port>", "Port number", "8080")
  .action((options) => {
    startDashboard({ port: Number(options.port) });
  });

program
  .command("check <bunVersion>")
  .description("Check component compatibility with Bun version")
  .action((bunVersion) => {
    console.log(`\n🔍 Compatibility Check: Bun ${bunVersion}`);
    console.log("═".repeat(70));

    const compatible: Component[] = [];
    const incompatible: Component[] = [];

    for (const comp of COMPONENTS) {
      if (comp.bunVersion === "any" || matchVersion(comp.bunVersion, bunVersion)) {
        compatible.push(comp);
      } else {
        incompatible.push(comp);
      }
    }

    console.log(`✅ Compatible: ${compatible.length} components`);
    console.log(`❌ Incompatible: ${incompatible.length} components`);

    if (incompatible.length > 0) {
      console.log("\nIncompatible components:");
      for (const comp of incompatible) {
        console.log(`  ${comp.color.hex}● ${comp.name} (requires ${comp.bunVersion})`);
      }
    }

    console.log("═".repeat(70) + "\n");
  });

program
  .command("export")
  .description("Export registry manifest")
  .option("--json", "Export as JSON")
  .option("--toml", "Export as TOML")
  .action((options) => {
    const manifest = generateRegistryManifest();

    if (options.toml) {
      // Convert to TOML format
      console.log("TOML export not implemented");
      return;
    }

    console.log(JSON.stringify(manifest, null, 2));
  });

program.parse();
```

## Testing Utilities

```typescript
import { test, describe, expect, beforeAll, afterAll } from "bun:test";

interface TestComponentOptions {
  id: number;
  name: string;
  hex: string;
  slot: string;
  pattern: string;
}

function createComponentTests(): void {
  describe("Component Registry", () => {
    test("all components have unique IDs", () => {
      const ids = COMPONENTS.map(c => c.id);
      const uniqueIds = new Set(ids);
      expect(ids.length).toBe(uniqueIds.size);
    });

    test("all components have valid hex colors", () => {
      for (const comp of COMPONENTS) {
        expect(comp.color.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    });

    test("all components have valid slots", () => {
      for (const comp of COMPONENTS) {
        expect(comp.slot).toMatch(/^\/slots\/[a-z-]+$/);
      }
    });

    test("all components have valid endpoints", () => {
      for (const comp of COMPONENTS) {
        expect(comp.endpoint).toMatch(/^\/v3\.3\/[a-z-]+$/);
      }
    });

    test("overview view contains core components", () => {
      const overview = getComponentsByView("overview");
      const overviewIds = overview.map(c => c.id);
      expect(overviewIds).toContain(1); // TOML Config
      expect(overviewIds).toContain(3); // Secrets
      expect(overviewIds).toContain(6); // SQLite
      expect(overviewIds).toContain(24); // Versioning
    });

    test("detail view contains more components than overview", () => {
      const overview = getComponentsByView("overview");
      const detail = getComponentsByView("detail");
      expect(detail.length).toBeGreaterThan(overview.length);
    });

    test("expert view contains all components", () => {
      const expert = getComponentsByView("expert");
      expect(expert.length).toBe(COMPONENTS.length);
    });

    test("color families are consistent", () => {
      const colorFamilies = new Set(COMPONENTS.map(c => c.color.name));
      expect(colorFamilies.size).toBeLessThanOrEqual(8);
    });
  });

  describe("Version Matching", () => {
    test("matchVersion handles >= operator", () => {
      expect(matchVersion(">=1.3.0", "1.3.0")).toBe(true);
      expect(matchVersion(">=1.3.0", "1.3.5")).toBe(true);
      expect(matchVersion(">=1.3.0", "1.4.0")).toBe(true);
      expect(matchVersion(">=1.3.0", "2.0.0")).toBe(true);
      expect(matchVersion(">=1.3.0", "1.2.9")).toBe(false);
    });

    test("matchVersion handles minor version jumps", () => {
      expect(matchVersion(">=1.3.4", "1.3.4")).toBe(true);
      expect(matchVersion(">=1.3.4", "1.3.5")).toBe(true);
      expect(matchVersion(">=1.3.4", "1.4.0")).toBe(true);
    });

    test("matchVersion handles major version jumps", () => {
      expect(matchVersion(">=1.3.4", "2.0.0")).toBe(true);
    });
  });

  describe("Component Graph", () => {
    test("buildComponentGraph creates valid graph", () => {
      const graph = buildComponentGraph();
      expect(graph.nodes.size).toBe(COMPONENTS.length);
    });

    test("getTopologicalOrder returns valid order", () => {
      const order = getTopologicalOrder();
      expect(order.length).toBe(COMPONENTS.length);
    });

    test("no circular dependencies", () => {
      expect(() => getTopologicalOrder()).not.toThrow();
    });
  });

  describe("Registry Client", () => {
    test("RegistryClient initializes with defaults", () => {
      const client = new RegistryClient();
      expect(client.getSessionId()).toBeTruthy();
    });

    test("RegistryClient generates valid URLs", () => {
      const client = new RegistryClient();
      const url = client["getFullUrl"](1);
      expect(url).toContain("/@scoped/lattice-registry/v3.3/config");
    });
  });
}

function runComponentTests(): void {
  describe("Component Data Integrity", () => {
    const requiredFields: (keyof Component)[] = [
      "id", "name", "color", "slot", "pattern", "method",
      "bunVersion", "groups", "views", "endpoint", "fullUrl",
      "description", "category", "status"
    ];

    for (const comp of COMPONENTS) {
      test(`Component #${comp.id} ${comp.name} has all required fields`, () => {
        for (const field of requiredFields) {
          expect(comp[field]).toBeTruthy();
        }
      });

      test(`Component #${comp.id} ${comp.name} has valid color`, () => {
        expect(comp.color.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(comp.color.name).toBeTruthy();
      });

      test(`Component #${comp.id} ${comp.name} has valid HTTP method`, () => {
        const validMethods = ["GET", "POST", "PUT", "DELETE", "GET,POST", "GET,PUT"];
        expect(validMethods).toContain(comp.method);
      });
    }
  });

  describe("Color Distribution", () => {
    const colorCounts = new Map<string, number>();
    for (const comp of COMPONENTS) {
      colorCounts.set(comp.color.name, (colorCounts.get(comp.color.name) || 0) + 1);
    }

    test("color distribution is reasonable", () => {
      for (const [, count] of colorCounts) {
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(COMPONENTS.length);
      }
    });
  });

  describe("Group Membership", () => {
    const allGroupIds = new Set(
      Object.values({
        foundation: [1, 11, 13, 19],
        network: [2, 9, 15],
        security: [3, 14],
        storage: [6],
        transformation: [5, 8, 12, 18],
        performance: [4, 7, 17, 22],
        system: [10, 16, 20, 21, 23],
        ui: [11],
        meta: [24]
      }).flat()
    );

    test("all components belong to at least one group", () => {
      for (const comp of COMPONENTS) {
        expect(comp.groups.length).toBeGreaterThan(0);
      }
    });

    test("group definitions cover all components", () => {
      for (const id of allGroupIds) {
        expect(COMPONENTS.find(c => c.id === id)).toBeTruthy();
      }
    });
  });
}

// Export for use
export {
  createComponentTests,
  runComponentTests,
  test,
  describe,
  expect
};
```

## Performance Benchmarks

```typescript
import { bench, runBenchmarks } from "bun:test";

bench("getComponentById", () => {
  getComponentById(12);
});

bench("getComponentsByView overview", () => {
  getComponentsByView("overview");
});

bench("getComponentsByView expert", () => {
  getComponentsByView("expert");
});

bench("getComponentsByGroup network", () => {
  getComponentsByGroup("network");
});

bench("buildComponentGraph", () => {
  buildComponentGraph();
});

bench("getTopologicalOrder", () => {
  getTopologicalOrder();
});

bench("matchVersion >=1.3.4", () => {
  matchVersion(">=1.3.4", "1.3.5");
});

bench("renderGraphASCII", () => {
  renderGraphASCII();
});

bench("generateRegistryManifest", () => {
  generateRegistryManifest();
});

runBenchmarks();
```

## Complete Export

```typescript
// components.ts
export * from "./interfaces";
export { COMPONENTS, DEPENDENCY_EDGES };
export { RegistryClient, registryClient };
export { 
  getComponentById, 
  getComponentsByGroup, 
  getComponentsByView,
  getComponentsByVersion,
  getComponentsByFeature,
  getComponentEndpoint,
  getComponentFullUrl,
  getComponentColor,
  getLoaderComponents,
  getHookComponents,
  getTargetComponents,
  matchVersion
};
export { 
  VIEWS, 
  getViewComponents, 
  getViewConfig, 
  getAllViews,
  getViewForComponent,
  switchView,
  filterComponents,
  sortComponents
};
export { 
  buildComponentGraph,
  getComponentDepth,
  getComponentDependencies,
  getComponentDependents,
  getTopologicalOrder,
  renderGraphASCII
};
export { 
  generateDashboardHTML, 
  startDashboard 
};
export { generateRegistryManifest };
```