/**
 * Position kitchen devices vertically along the left wall.
 *
 * Devices are stacked bottom-to-top, against the left wall.
 * A 1200mm corridor is to the right of the devices.
 *
 * When the left wall is vertical (rectangle / right-triangle):
 *
 *   ┌── kitchen zone ──┐
 *   │  ███   corridor   │  ← device at x = 0
 *   │  ███              │
 *   │  ███   corridor   │
 *   │  ███              │
 *   └──────────────────┘
 *
 * When the left wall is sloped (equilateral triangle):
 *
 *       /── kitchen zone ──┐
 *      / ███   corridor    │  ← device.x follows slope
 *     /  ███               │
 *    / ███     corridor    │
 *   /  ███                 │
 *   └──────────────────────┘
 *
 * Each device's x is calculated so its top-left corner sits on the wall:
 *   x = (cursorY + device.height) × leftWallSlope
 */

import type {
  DeviceSpec,
  KitchenSize,
  PlacedDevice,
  Polygon,
} from "../types.js";

/** Translate a polygon by (dx, dy). */
function translateOutline(outline: Polygon, dx: number, dy: number): Polygon {
  return outline.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

/**
 * Layout all kitchen devices.
 *
 * @param devices        - Kitchen devices in order.
 * @param kitchenSize    - Pre-computed kitchen dimensions.
 * @param kitchenOrigin  - Bottom-left (x, y) of the kitchen zone on the site.
 * @param leftWallSlope  - Δx/Δy of the left wall (0 for vertical walls).
 */
export function layoutKitchenDevices(
  devices: DeviceSpec[],
  kitchenSize: KitchenSize,
  kitchenOrigin: { x: number; y: number },
  leftWallSlope: number = 0
): PlacedDevice[] {
  const placed: PlacedDevice[] = [];

  // Devices stack from bottom (y = kitchenOrigin.y) upward.
  let cursorY = kitchenOrigin.y;

  for (const device of devices) {
    // For a sloped left wall, the device x shifts right as y increases.
    // Position the device so its top-left corner touches the wall:
    //   wallX_at_top = (cursorY + device.height) × leftWallSlope
    const x =
      kitchenOrigin.x +
      (cursorY - kitchenOrigin.y + device.height) * leftWallSlope;
    const y = cursorY;

    placed.push({
      name: device.name,
      x,
      y,
      width: device.width,
      height: device.height,
      outline: device.outline,
      placedOutline: translateOutline(device.outline, x, y),
      pdfPath: device.pdfPath,
    });

    cursorY += device.height;
  }

  return placed;
}
