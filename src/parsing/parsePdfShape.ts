/**
 * Extract vector outline paths from a PDF file using pdfjs-dist.
 *
 * Walks the operator list of the first page, collects path-drawing
 * commands (moveTo, lineTo, curveTo*, rectangle, closePath) and
 * returns a normalized Polygon whose bounding box starts at (0, 0).
 */

import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Point, Polygon } from "../types.js";

// ---------------------------------------------------------------------------
// Bezier helpers
// ---------------------------------------------------------------------------

/**
 * Approximate a cubic Bezier curve as a polyline.
 * Returns intermediate + endpoint (excludes start point).
 */
function cubicBezierToPolyline(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  segments = 8
): Point[] {
  const pts: Point[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const x =
      u * u * u * p0.x +
      3 * u * u * t * p1.x +
      3 * u * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      u * u * u * p0.y +
      3 * u * u * t * p1.y +
      3 * u * t * t * p2.y +
      t * t * t * p3.y;
    pts.push({ x, y });
  }
  return pts;
}

/**
 * Approximate a quadratic Bezier curve as a polyline.
 */
function quadBezierToPolyline(
  p0: Point,
  p1: Point,
  p2: Point,
  segments = 8
): Point[] {
  const pts: Point[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
    const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
    pts.push({ x, y });
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Normalize polygon to origin (0,0)
// ---------------------------------------------------------------------------

function normalizePolygon(polygon: Polygon): Polygon {
  if (polygon.length === 0) return polygon;

  let minX = Infinity;
  let minY = Infinity;
  for (const p of polygon) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
  }

  return polygon.map((p) => ({ x: p.x - minX, y: p.y - minY }));
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract the vector outline from the first page of a PDF file.
 *
 * @param pdfPath - Absolute or relative path to the PDF file.
 * @returns A Polygon normalized so its bounding box starts at (0, 0).
 */
export async function parsePdfShape(pdfPath: string): Promise<Polygon> {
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
      // constructPath bundles sub-operators:
      //   args[0] = array of OPS codes
      //   args[1] = flat array of numeric arguments
      const ops = args[0] as number[];
      const data = args[1] as number[];
      let idx = 0;

      for (const op of ops) {
        if (op === OPS.moveTo) {
          // Start a new sub-path
          if (currentPath.length > 0) {
            allPaths.push([...currentPath]);
          }
          currentPath = [];
          cursor = { x: data[idx], y: data[idx + 1] };
          currentPath.push({ ...cursor });
          idx += 2;
        } else if (op === OPS.lineTo) {
          cursor = { x: data[idx], y: data[idx + 1] };
          currentPath.push({ ...cursor });
          idx += 2;
        } else if (op === OPS.curveTo) {
          // Cubic Bezier: cp1, cp2, end
          const cp1: Point = { x: data[idx], y: data[idx + 1] };
          const cp2: Point = { x: data[idx + 2], y: data[idx + 3] };
          const end: Point = { x: data[idx + 4], y: data[idx + 5] };
          currentPath.push(...cubicBezierToPolyline(cursor, cp1, cp2, end));
          cursor = end;
          idx += 6;
        } else if (op === OPS.curveTo2) {
          // Cubic Bezier with first control point = current point
          const cp2: Point = { x: data[idx], y: data[idx + 1] };
          const end: Point = { x: data[idx + 2], y: data[idx + 3] };
          currentPath.push(
            ...cubicBezierToPolyline(cursor, cursor, cp2, end)
          );
          cursor = end;
          idx += 4;
        } else if (op === OPS.curveTo3) {
          // Cubic Bezier with second control point = end point
          const cp1: Point = { x: data[idx], y: data[idx + 1] };
          const end: Point = { x: data[idx + 2], y: data[idx + 3] };
          currentPath.push(...cubicBezierToPolyline(cursor, cp1, end, end));
          cursor = end;
          idx += 4;
        } else if (op === OPS.rectangle) {
          // Rectangle: x, y, w, h
          const rx = data[idx];
          const ry = data[idx + 1];
          const rw = data[idx + 2];
          const rh = data[idx + 3];
          if (currentPath.length > 0) {
            allPaths.push([...currentPath]);
          }
          currentPath = [
            { x: rx, y: ry },
            { x: rx + rw, y: ry },
            { x: rx + rw, y: ry + rh },
            { x: rx, y: ry + rh },
          ];
          cursor = { x: rx, y: ry };
          allPaths.push([...currentPath]);
          currentPath = [];
          idx += 4;
        } else if (op === OPS.closePath) {
          // Close path — push first point to close the loop
          if (currentPath.length > 0) {
            allPaths.push([...currentPath]);
            currentPath = [];
          }
        }
      }
    }
  }

  // Flush remaining path
  if (currentPath.length > 0) {
    allPaths.push(currentPath);
  }

  // Pick the largest path by bounding box area as the device outline
  let bestPath: Polygon = [];
  let bestArea = -1;

  for (const path of allPaths) {
    if (path.length < 2) continue;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of path) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const area = (maxX - minX) * (maxY - minY);
    if (area > bestArea) {
      bestArea = area;
      bestPath = path;
    }
  }

  await doc.destroy();

  if (bestPath.length === 0) {
    throw new Error(`No vector paths found in PDF: ${pdfPath}`);
  }

  return normalizePolygon(bestPath);
}
