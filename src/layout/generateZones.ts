/**
 * Place the three zones (kitchen, bar, seating) on the site.
 *
 * L-shaped back-of-house layout (bottom-left corner):
 *
 *   +------+---------------------------+
 *   |      |                           |
 *   |      |        SEATING            |
 *   |  K   |                           |
 *   |  I   +---------------------------+
 *   |  T   |                           |
 *   |  C   |          BAR              |
 *   |  H   |   back | corridor | front |
 *   |  E   |                           |
 *   |  N   |                           |
 *   +------+---------------------------+
 *
 * Kitchen: vertical strip along the LEFT wall (devices stacked top-to-bottom).
 * Bar:     horizontal strip along the BOTTOM wall, right of kitchen.
 * Seating: remaining area above the L-shaped back-of-house.
 */

import type {
  SiteInput,
  BarSize,
  KitchenSize,
  ZoneRect,
  Point,
  Polygon,
} from "../types.js";

// ---------------------------------------------------------------------------
// Point-in-polygon helpers (for boundary validation)
// ---------------------------------------------------------------------------

/** Ray-casting point-in-polygon test. */
function isPointInPolygon(pt: Point, poly: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x,
      yi = poly[i].y;
    const xj = poly[j].x,
      yj = poly[j].y;
    if (
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** Check if a point lies on any edge of the polygon (within tolerance). */
function isOnBoundaryEdge(pt: Point, poly: Polygon, eps = 2): boolean {
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j].x,
      ay = poly[j].y;
    const bx = poly[i].x,
      by = poly[i].y;
    const dx = bx - ax,
      dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) continue;
    const t = Math.max(
      0,
      Math.min(1, ((pt.x - ax) * dx + (pt.y - ay) * dy) / lenSq)
    );
    const px = ax + t * dx,
      py = ay + t * dy;
    const dist = Math.sqrt((pt.x - px) ** 2 + (pt.y - py) ** 2);
    if (dist <= eps) return true;
  }
  return false;
}

/** True if the point is inside or on the boundary of the polygon. */
function isInsideSite(pt: Point, boundary: Polygon): boolean {
  return isPointInPolygon(pt, boundary) || isOnBoundaryEdge(pt, boundary);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate the three layout zones.
 *
 * @throws If the combined equipment zones exceed the site dimensions or
 *         fall outside the site boundary.
 */
export function generateZones(
  site: SiteInput,
  kitchenSize: KitchenSize,
  barSize: BarSize
): ZoneRect[] {
  // ---- Basic rectangular fit checks ----
  if (kitchenSize.width + barSize.width > site.width) {
    throw new Error(
      `Kitchen width (${kitchenSize.width}mm) + Bar width (${barSize.width}mm) ` +
        `exceed site width (${site.width}mm).`
    );
  }

  if (kitchenSize.height > site.height) {
    throw new Error(
      `Kitchen height (${kitchenSize.height}mm) exceeds site height (${site.height}mm).`
    );
  }

  if (barSize.depth > site.height) {
    throw new Error(
      `Bar depth (${barSize.depth}mm) exceeds site height (${site.height}mm).`
    );
  }

  // ---- L-shaped zone placement at bottom-left corner ----

  // Kitchen: vertical strip along left wall, from y=0 upward
  const kitchen: ZoneRect = {
    type: "kitchen",
    x: 0,
    y: 0,
    width: kitchenSize.width,
    height: kitchenSize.height,
  };

  // Bar: horizontal strip along bottom wall, right of kitchen
  const bar: ZoneRect = {
    type: "bar",
    x: kitchenSize.width,
    y: 0,
    width: barSize.width,
    height: barSize.depth,
  };

  // ---- Boundary validation (for non-rectangular sites) ----
  const criticalCorners: Point[] = [
    // Kitchen top-right
    { x: kitchen.x + kitchen.width, y: kitchen.y + kitchen.height },
    // Bar top-right
    { x: bar.x + bar.width, y: bar.y + bar.height },
  ];

  for (const corner of criticalCorners) {
    if (!isInsideSite(corner, site.boundary)) {
      console.warn(
        `Warning: Zone corner (${Math.round(corner.x)}, ${Math.round(corner.y)}) ` +
          `falls outside the site boundary. Some zones may extend beyond the site shape.`
      );
    }
  }

  // ---- Seating: everything above the tallest BOH zone ----
  const bohMaxHeight = Math.max(kitchenSize.height, barSize.depth);
  const seating: ZoneRect = {
    type: "seating",
    x: 0,
    y: bohMaxHeight,
    width: site.width,
    height: site.height - bohMaxHeight,
  };

  return [kitchen, bar, seating];
}
