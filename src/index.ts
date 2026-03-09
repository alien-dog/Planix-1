/**
 * CLI entry point for the coffee shop layout generator.
 *
 * Usage:
 *
 *   # PDF mode — provide site PDF + equipment folders:
 *   node dist/index.js \
 *     --site-pdf ./data/site.pdf \
 *     --site-width 10000 \
 *     --site-height 8000 \
 *     --bar-front ./data/bar_front \
 *     --bar-back  ./data/bar_back \
 *     --kitchen   ./data/kitchen
 *
 *   # Demo mode — generate a built-in shape:
 *   node dist/index.js \
 *     --demo rectangle \
 *     --site-width 10000 \
 *     --site-height 8000 \
 *     --bar-front ./data/bar_front \
 *     --bar-back  ./data/bar_back \
 *     --kitchen   ./data/kitchen
 */

import {
  generateLayout,
  type GenerateLayoutConfig,
  type SiteConfig,
} from "./generateLayout.js";
import type { SiteShapeType } from "./types.js";

// ---------------------------------------------------------------------------
// Minimal arg parser (no external deps)
// ---------------------------------------------------------------------------

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

function requireArg(args: string[], flag: string): string {
  const val = getArg(args, flag);
  if (val === undefined) {
    throw new Error(`Missing required argument: ${flag}`);
  }
  return val;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // --- Site config ---
  const demo = getArg(args, "--demo");
  const sitePdf = getArg(args, "--site-pdf");

  const siteWidth = Number(requireArg(args, "--site-width"));
  const siteHeight = Number(requireArg(args, "--site-height"));

  if (isNaN(siteWidth) || isNaN(siteHeight)) {
    throw new Error("--site-width and --site-height must be numbers (mm).");
  }

  let siteConfig: SiteConfig;

  if (demo) {
    const validShapes: SiteShapeType[] = ["rectangle", "right_triangle"];
    if (!validShapes.includes(demo as SiteShapeType)) {
      throw new Error(
        `Invalid demo shape "${demo}". Valid: ${validShapes.join(", ")}`
      );
    }
    siteConfig = {
      mode: "demo",
      shape: demo as SiteShapeType,
      width: siteWidth,
      height: siteHeight,
    };
  } else if (sitePdf) {
    siteConfig = {
      mode: "pdf",
      pdfPath: sitePdf,
      width: siteWidth,
      height: siteHeight,
    };
  } else {
    throw new Error("Provide either --demo <shape> or --site-pdf <path>.");
  }

  // --- Equipment paths ---
  const barFrontDir = requireArg(args, "--bar-front");
  const barBackDir = requireArg(args, "--bar-back");
  const kitchenDir = requireArg(args, "--kitchen");

  const config: GenerateLayoutConfig = {
    equipment: { barFrontDir, barBackDir, kitchenDir },
    site: siteConfig,
  };

  // --- Run ---
  const layout = await generateLayout(config);

  // --- Output ---
  console.log(JSON.stringify(layout, null, 2));
}

main().catch((err) => {
  console.error("Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
