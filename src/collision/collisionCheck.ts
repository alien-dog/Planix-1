/**
 * Polygon-polygon collision detection using the Separating Axis Theorem (SAT).
 *
 * For each pair of placed devices, we test whether their `placedOutline`
 * polygons overlap. If any pair overlaps, it is reported as a collision.
 */

import type { PlacedDevice, Polygon } from "../types.js";
import { normals, project, intervalsOverlap } from "./geometry.js";

// ---------------------------------------------------------------------------
// SAT overlap test
// ---------------------------------------------------------------------------

/**
 * Test whether two convex polygons overlap using SAT.
 *
 * @returns `true` if the polygons overlap (collide).
 */
export function polygonsOverlap(a: Polygon, b: Polygon): boolean {
  // Test all axes from polygon A's normals
  for (const axis of normals(a)) {
    const projA = project(a, axis);
    const projB = project(b, axis);
    if (!intervalsOverlap(projA, projB)) {
      return false; // separating axis found → no overlap
    }
  }

  // Test all axes from polygon B's normals
  for (const axis of normals(b)) {
    const projA = project(a, axis);
    const projB = project(b, axis);
    if (!intervalsOverlap(projA, projB)) {
      return false;
    }
  }

  // No separating axis found → polygons overlap
  return true;
}

// ---------------------------------------------------------------------------
// Collision pair
// ---------------------------------------------------------------------------

export interface CollisionPair {
  deviceA: string;
  deviceB: string;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Check all placed devices for pairwise collisions.
 *
 * @returns An array of colliding pairs (empty = no collisions).
 */
export function collisionCheck(devices: PlacedDevice[]): CollisionPair[] {
  const collisions: CollisionPair[] = [];

  for (let i = 0; i < devices.length; i++) {
    for (let j = i + 1; j < devices.length; j++) {
      const a = devices[i];
      const b = devices[j];

      if (polygonsOverlap(a.placedOutline, b.placedOutline)) {
        collisions.push({ deviceA: a.name, deviceB: b.name });
      }
    }
  }

  return collisions;
}
