/**
 * Place devices sequentially along an arbitrary wall segment.
 *
 * Each device is rotated so that:
 *   • its HEIGHT dimension runs along the wall direction
 *   • its WIDTH  dimension extends perpendicular (inward) from the wall
 *
 * For a horizontal wall (angle 0) this degenerates to normal left-to-right
 * placement.  For the 60° left wall of an equilateral triangle, the devices
 * are rotated and stacked along the slope.
 *
 *        wall end
 *       ╱
 *      ╱ ┌───┐  ← device (rotated to hug the wall)
 *     ╱  └───┘
 *    ╱ ┌───┐
 *   ╱  └───┘
 *  ╱
 * wall start
 */

import type { DeviceSpec, PlacedDevice, Point, Polygon } from "../types.js";

/**
 * Layout devices along a wall.
 *
 * @param devices        Devices to place (in order, first = closest to wallStart).
 * @param wallStart      Start point of the wall (mm).
 * @param wallEnd        End point of the wall (mm).
 * @param startOffset    Distance along the wall (mm) before the first device.
 * @returns Placed devices with rotated outlines and bounding-box coordinates.
 */
export function layoutDevicesAlongWall(
  devices: DeviceSpec[],
  wallStart: Point,
  wallEnd: Point,
  startOffset: number
): PlacedDevice[] {
  const dx = wallEnd.x - wallStart.x;
  const dy = wallEnd.y - wallStart.y;
  const wallLength = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx); // wall angle in radians
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  // Wall direction (unit)
  const dirX = cosA;
  const dirY = sinA;

  // Inward normal – right perpendicular of wall direction.
  // For a CCW-wound polygon this points into the interior.
  const normX = sinA;   // dirY
  const normY = -cosA;  // -dirX

  const placed: PlacedDevice[] = [];
  let cursor = startOffset; // distance along wall to current device origin

  for (const device of devices) {
    // Device origin on the wall (bottom-left in device-local coords)
    const wx = wallStart.x + cursor * dirX;
    const wy = wallStart.y + cursor * dirY;

    // Transform the device outline from local coords to world coords.
    // Local x (width) → inward normal, local y (height) → wall direction.
    const placedOutline: Polygon = device.outline.map((p) => ({
      x: wx + p.y * cosA + p.x * normX,
      y: wy + p.y * sinA + p.x * normY,
    }));

    // Compute axis-aligned bounding box for hit-testing
    const xs = placedOutline.map((p) => p.x);
    const ys = placedOutline.map((p) => p.y);
    const bbX = Math.min(...xs);
    const bbY = Math.min(...ys);
    const bbW = Math.max(...xs) - bbX;
    const bbH = Math.max(...ys) - bbY;

    placed.push({
      name: device.name,
      x: bbX,
      y: bbY,
      width: bbW,
      height: bbH,
      outline: device.outline,
      placedOutline,
      pdfPath: device.pdfPath,
      rotation: angle,
      deviceWidth: device.width,
      deviceHeight: device.height,
      wallOrigin: { x: wx, y: wy },
    });

    cursor += device.height; // advance by the device's height (along-wall dim)
  }

  return placed;
}

/**
 * Calculate the minimum starting offset along a wall so that device corners
 * do not drop below a given Y coordinate (e.g. top of bar zone).
 *
 * For a wall at angle θ, a device at offset t has its lowest world-y at:
 *   min_y = wallStart.y + t × sin(θ) − maxDeviceWidth × cos(θ)
 *
 * Solving for min_y ≥ minY:
 *   t ≥ (minY − wallStart.y + maxDeviceWidth × cos(θ)) / sin(θ)
 */
export function computeWallStartOffset(
  wallAngle: number,
  wallStartY: number,
  maxDeviceWidth: number,
  minY: number
): number {
  const sinA = Math.sin(wallAngle);
  if (sinA <= 0) return 0; // horizontal or downward wall – no offset needed
  const cosA = Math.cos(wallAngle);
  return Math.max(0, (minY - wallStartY + maxDeviceWidth * cosA) / sinA);
}
