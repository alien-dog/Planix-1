/**
 * Position bar devices within the bar zone.
 *
 * Layout (looking from above, y increases upward):
 *
 *   ┌─────────── bar zone ───────────┐
 *   │  back row (against wall)       │  <- top of bar zone
 *   │  ███ ███ ███                   │
 *   │                                │
 *   │  ← 1200mm corridor →          │
 *   │                                │
 *   │  front row (customer side)     │  <- bottom of bar zone
 *   │  ███ ███ ███                   │
 *   └────────────────────────────────┘
 *
 * Devices are placed left-to-right within each row.
 */

import type { DeviceSpec, BarSize, PlacedDevice, Polygon } from "../types.js";

/** Translate a polygon by (dx, dy). */
function translateOutline(outline: Polygon, dx: number, dy: number): Polygon {
  return outline.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

/**
 * Layout all bar devices.
 *
 * @param frontDevices - Front-row devices.
 * @param backDevices  - Back-row devices.
 * @param barSize      - Pre-computed bar dimensions.
 * @param barOrigin    - Top-left (x, y) of the bar zone on the site.
 */
export function layoutBarDevices(
  frontDevices: DeviceSpec[],
  backDevices: DeviceSpec[],
  barSize: BarSize,
  barOrigin: { x: number; y: number }
): PlacedDevice[] {
  const placed: PlacedDevice[] = [];

  // --- Back row: placed at the top of the bar zone (against the wall) ---
  // Back row Y = barOrigin.y (top edge of bar zone)
  let cursorX = barOrigin.x;
  for (const device of backDevices) {
    const x = cursorX;
    const y = barOrigin.y;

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

    cursorX += device.width;
  }

  // --- Front row: placed at the bottom of the bar zone (customer side) ---
  // Front row Y = barOrigin.y + barSize.depth - barSize.frontRowDepth
  const frontRowY = barOrigin.y + barSize.depth - barSize.frontRowDepth;
  cursorX = barOrigin.x;
  for (const device of frontDevices) {
    const x = cursorX;
    const y = frontRowY;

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

    cursorX += device.width;
  }

  return placed;
}
