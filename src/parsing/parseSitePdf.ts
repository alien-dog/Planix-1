/**
 * Parse a site PDF to extract the boundary shape, then scale it to
 * the user-provided real-world dimensions (mm).
 *
 * The PDF only provides the *shape* — not the actual physical size.
 */

import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Point, Polygon, SiteInput } from "../types.js";

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Compute axis-aligned bounding box of a polygon. */
function bbox(poly: Polygon): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Translate polygon so its bounding-box origin is (0, 0), then scale
 * to fit `targetWidth × targetHeight` in mm.
 */
function normalizeAndScale(
  poly: Polygon,
  targetWidth: number,
  targetHeight: number
): Polygon {
  const { minX, minY, maxX, maxY } = bbox(poly);
  const rawW = maxX - minX;
  const rawH = maxY - minY;

  if (rawW === 0 || rawH === 0) {
    throw new Error("Site boundary polygon has zero width or height.");
  }

  const scaleX = targetWidth / rawW;
  const scaleY = targetHeight / rawH;

  return poly.map((p) => ({
    x: (p.x - minX) * scaleX,
    y: (p.y - minY) * scaleY,
  }));
}

// ---------------------------------------------------------------------------
// Extract boundary polygon from PDF (largest path by area)
// ---------------------------------------------------------------------------

async function extractLargestPath(pdfPath: string): Promise<Polygon> {
  const doc = await getDocument(pdfPath).promise;
  const page = await doc.getPage(1);
  const opList = await page.getOperatorList();

  const allPaths: Polygon[] = [];
  let currentPath: Point[] = [];
  let cursor: Point = { x: 0, y: 0 };

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i];

    if (fn === OPS.constructPath) {
      const ops = args[0] as number[];
      const data = args[1] as number[];
      let idx = 0;

      for (const op of ops) {
        if (op === OPS.moveTo) {
          if (currentPath.length > 0) allPaths.push([...currentPath]);
          currentPath = [];
          cursor = { x: data[idx], y: data[idx + 1] };
          currentPath.push({ ...cursor });
          idx += 2;
        } else if (op === OPS.lineTo) {
          cursor = { x: data[idx], y: data[idx + 1] };
          currentPath.push({ ...cursor });
          idx += 2;
        } else if (op === OPS.curveTo) {
          // Simplify cubic Bezier to straight line to endpoint
          cursor = { x: data[idx + 4], y: data[idx + 5] };
          currentPath.push({ ...cursor });
          idx += 6;
        } else if (op === OPS.curveTo2 || op === OPS.curveTo3) {
          cursor = { x: data[idx + 2], y: data[idx + 3] };
          currentPath.push({ ...cursor });
          idx += 4;
        } else if (op === OPS.rectangle) {
          const rx = data[idx],
            ry = data[idx + 1],
            rw = data[idx + 2],
            rh = data[idx + 3];
          if (currentPath.length > 0) allPaths.push([...currentPath]);
          allPaths.push([
            { x: rx, y: ry },
            { x: rx + rw, y: ry },
            { x: rx + rw, y: ry + rh },
            { x: rx, y: ry + rh },
          ]);
          currentPath = [];
          idx += 4;
        } else if (op === OPS.closePath) {
          if (currentPath.length > 0) {
            allPaths.push([...currentPath]);
            currentPath = [];
          }
        }
      }
    }
  }

  if (currentPath.length > 0) allPaths.push(currentPath);

  await doc.destroy();

  // Pick the path with the largest bounding-box area
  let best: Polygon = [];
  let bestArea = -1;

  for (const path of allPaths) {
    if (path.length < 3) continue;
    const b = bbox(path);
    const area = (b.maxX - b.minX) * (b.maxY - b.minY);
    if (area > bestArea) {
      bestArea = area;
      best = path;
    }
  }

  if (best.length === 0) {
    throw new Error(`No boundary polygon found in site PDF: ${pdfPath}`);
  }

  return best;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a site PDF for its shape and scale the boundary to real-world mm.
 *
 * @param pdfPath - Path to the site PDF file.
 * @param dimensions - User-provided real-world dimensions in mm.
 */
export async function parseSitePdf(
  pdfPath: string,
  dimensions: { width: number; height: number }
): Promise<SiteInput> {
  const rawBoundary = await extractLargestPath(pdfPath);
  const boundary = normalizeAndScale(rawBoundary, dimensions.width, dimensions.height);

  return {
    width: dimensions.width,
    height: dimensions.height,
    boundary,
  };
}
