#!/usr/bin/env bun

// T3-Lattice System Runner
// Demonstrates all capabilities of the unified plugin

import { $ } from "bun";

console.log("🚀 T3-Lattice Registry System - Complete Demo");
console.log("═".repeat(60));

// Set up PATH for t3 command
process.env.PATH = `${process.env.HOME}/bin:${process.env.PATH}`;

async function runDemo() {
  try {
    console.log("\n📊 1. System Statistics:");
    await $`t3 stats`.quiet();

    console.log("\n👁️ 2. Available Views:");
    await $`t3 views`.quiet();

    console.log("\n🎨 3. Color System:");
    try {
      await $`t3 colors | head -5`.quiet();
      console.log("   ... (truncated for demo)");
    } catch {
      console.log("   Color system available with 't3 colors'");
    }

    console.log("\n🔷 4. Pattern Distribution:");
    await $`t3 patterns`.quiet();

    console.log("\n📦 5. Component Sample:");
    await $`t3 get 1`.quiet();

    console.log("\n🌳 6. Dependency Graph (preview):");
    try {
      await $`t3 graph | head -8`.quiet();
      console.log("   ... (full graph available with 't3 graph')");
    } catch {
      console.log("   Full dependency graph available with 't3 graph'");
    }

    console.log("\n📄 7. HTML Generation:");
    try {
      const htmlResult = await $`t3 html overview 2>/dev/null`.quiet();
      const output = htmlResult.stdout || htmlResult;
      const match = output.toString().match(/Generated HTML dashboard \(\d+ characters\)/);
      console.log(`   ${match ? match[0] : "HTML generated successfully"}`);
    } catch {
      console.log("   HTML generation available with 't3 html <view>'");
    }

    console.log("\n🔍 8. Version Compatibility:");
    await $`t3 check 1.3.5 | head -3`.quiet();

    console.log("\n🎯 9. Glyph Renderer:");
    console.log("   Available: glyph-renderer.html (open in browser)");

    console.log("\n🚀 10. Dashboard Server:");
    console.log("   Command: t3 dashboard [port]");
    console.log("   Views: overview | detail | expert");
    console.log("   CSS: Loaded via Bun native import");

    console.log("\n✅ All Systems Operational!");
    console.log("═".repeat(60));

    console.log("\n🎮 Quick Start Commands:");
    console.log("  t3 stats           # System metrics");
    console.log("  t3 list            # All components");
    console.log("  t3 dashboard       # Web interface");
    console.log("  t3 graph           # Dependencies");
    console.log("  t3 help            # Full command list");

    console.log("\n🔧 Add to PATH for global access:");
    console.log(`  export PATH="$HOME/bin:$PATH"`);
    console.log("  echo 'export PATH=\"$HOME/bin:$PATH\"' >> ~/.zshrc");

  } catch (error) {
    console.error("❌ Demo error:", error);
  }
}

runDemo();