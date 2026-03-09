/**
 * Web server for the coffee shop layout visualizer.
 *
 * - GET /              → serves the HTML visualization page
 * - GET /api/layout    → generates and returns layout JSON
 *       ?shape=rectangle|right_triangle
 *       &width=25000
 *       &height=15000
 * - GET /pdf/…         → serves device PDF files (static)
 * - GET /pdfjs/…       → serves pdfjs-dist browser build (static)
 *
 * Equipment folder paths are still provided via CLI:
 *   node dist/server.js --bar-front ./data/bar_front \
 *     --bar-back ./data/bar_back --kitchen ./data/kitchen
 */

import express from "express";
import * as path from "node:path";
import {
  generateLayout,
  type GenerateLayoutConfig,
  type SiteConfig,
} from "./generateLayout.js";
import type { SiteShapeType, Layout, PlacedDevice } from "./types.js";

// ---------------------------------------------------------------------------
// Arg parsing – only equipment paths are required at startup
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
// Path helpers
// ---------------------------------------------------------------------------

/**
 * Convert a filesystem pdfPath (absolute) to a URL path relative to /pdf/.
 *
 * e.g. "/abs/path/data/bar_front/[400x350mm]_BOH_blender station.pdf"
 *   →  "/pdf/bar_front/%5B400x350mm%5D_BOH_blender%20station.pdf"
 */
function pdfPathToUrl(pdfPath: string, dataRoot: string): string {
  const relative = path.relative(dataRoot, pdfPath); // e.g. "bar_front/[400x350mm]_BOH_blender station.pdf"
  // URL-encode each path segment while keeping path separators
  const encoded = relative
    .split(path.sep)
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `/pdf/${encoded}`;
}

/**
 * Add pdfUrl to every device in the layout.
 */
function enrichLayoutWithPdfUrls(layout: Layout, dataRoot: string): Layout {
  return {
    ...layout,
    devices: layout.devices.map((d: PlacedDevice) => ({
      ...d,
      pdfUrl: pdfPathToUrl(d.pdfPath, dataRoot),
    })),
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const portArg = getArg(args, "--port");
  const port = portArg ? Number(portArg) : 3000;

  // Equipment paths from CLI (these stay constant)
  const barFrontDir = requireArg(args, "--bar-front");
  const barBackDir = requireArg(args, "--bar-back");
  const kitchenDir = requireArg(args, "--kitchen");

  // Resolve the common parent "data" directory for static serving.
  // All three dirs should be siblings under the same parent.
  const dataRoot = path.resolve(path.dirname(barFrontDir));

  const app = express();

  // Serve static files from public/
  const publicDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname),
    "..",
    "public"
  );
  app.use(express.static(publicDir));

  // Serve device PDF files at /pdf/
  app.use("/pdf", express.static(dataRoot));

  // Serve pdfjs-dist browser build at /pdfjs/
  const pdfjsDir = path.resolve("node_modules/pdfjs-dist");
  app.use("/pdfjs", express.static(pdfjsDir));

  // ---- API: generate layout on-demand ----
  app.get("/api/layout", async (req, res) => {
    const shape = (req.query.shape as string) || "rectangle";
    const width = Number(req.query.width);
    const height = Number(req.query.height);

    if (!width || !height || isNaN(width) || isNaN(height)) {
      res.status(400).json({
        error: "Missing or invalid query params: width, height (mm).",
      });
      return;
    }

    const validShapes: SiteShapeType[] = ["rectangle", "right_triangle", "equilateral_triangle"];
    if (!validShapes.includes(shape as SiteShapeType)) {
      res.status(400).json({
        error: `Invalid shape "${shape}". Valid: ${validShapes.join(", ")}`,
      });
      return;
    }

    const siteConfig: SiteConfig = {
      mode: "demo",
      shape: shape as SiteShapeType,
      width,
      height,
    };

    const config: GenerateLayoutConfig = {
      equipment: { barFrontDir, barBackDir, kitchenDir },
      site: siteConfig,
    };

    try {
      console.log(
        `Generating layout: shape=${shape}, ${width}×${height} mm ...`
      );
      const layout: Layout = await generateLayout(config);

      // Enrich devices with pdfUrl for the frontend
      const enriched = enrichLayoutWithPdfUrls(layout, dataRoot);

      console.log(
        `  → ${enriched.zones.length} zones, ${enriched.devices.length} devices`
      );
      res.json(enriched);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error("Layout error:", msg);
      res.status(500).json({ error: msg });
    }
  });

  app.listen(port, () => {
    console.log(`\n  Layout visualizer running at:\n`);
    console.log(`    http://localhost:${port}\n`);
  });
}

main().catch((err) => {
  console.error("Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
