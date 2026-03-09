/**
 * Polygon geometry utilities for the Separating Axis Theorem (SAT).
 */

import type { Point, Polygon } from "../types.js";

// ---------------------------------------------------------------------------
// Edge / normal computation
// ---------------------------------------------------------------------------

/**
 * Compute the edge vectors of a polygon (vertex[i] → vertex[i+1]).
 */
export function edges(poly: Polygon): Point[] {
  const result: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    result.push({
      x: poly[j].x - poly[i].x,
      y: poly[j].y - poly[i].y,
    });
  }
  return result;
}

/**
 * Compute the outward-facing normal for each edge.
 * The normals are perpendicular to the edges (rotated 90° CW).
 * They do NOT need to be unit-length for SAT projection comparison.
 */
export function normals(poly: Polygon): Point[] {
  return edges(poly).map((e) => ({ x: -e.y, y: e.x }));
}

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

/** Project all vertices of a polygon onto an axis and return [min, max]. */
export function project(
  poly: Polygon,
  axis: Point
): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;

  for (const p of poly) {
    const dot = p.x * axis.x + p.y * axis.y;
    if (dot < min) min = dot;
    if (dot > max) max = dot;
  }

  return { min, max };
}

// ---------------------------------------------------------------------------
// Overlap test (1-D intervals)
// ---------------------------------------------------------------------------

/** Check if two 1-D intervals overlap. */
export function intervalsOverlap(
  a: { min: number; max: number },
  b: { min: number; max: number }
): boolean {
  return a.max > b.min && b.max > a.min;
}
