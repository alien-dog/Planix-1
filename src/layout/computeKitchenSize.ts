/**
 * Compute the overall kitchen zone dimensions from the kitchen devices.
 *
 * The kitchen is a **vertical** strip along the left wall:
 *
 *   width  = max(device.width) + corridor (1200mm) + slopeOffset
 *   height = sum(device.height)          (devices stacked bottom-to-top)
 *
 * When the left wall is sloped (e.g. equilateral triangle), devices are
 * pushed to the right as they go higher. The additional horizontal space
 * consumed by the slope is  height × leftWallSlope.
 */

import { CORRIDOR_WIDTH } from "../constants.js";
import type { DeviceSpec, KitchenSize } from "../types.js";

/**
 * @param devices       - Kitchen devices arranged vertically along the left wall.
 * @param leftWallSlope - Δx/Δy of the left wall (0 for vertical walls).
 */
export function computeKitchenSize(
  devices: DeviceSpec[],
  leftWallSlope: number = 0
): KitchenSize {
  if (devices.length === 0) {
    throw new Error("Kitchen must have at least one device.");
  }

  const deviceMaxWidth = Math.max(...devices.map((d) => d.width));
  const totalHeight = devices.reduce((s, d) => s + d.height, 0);

  // Extra horizontal offset at the top of the kitchen caused by the slope
  const slopeOffset = totalHeight * leftWallSlope;

  const width = slopeOffset + deviceMaxWidth + CORRIDOR_WIDTH;

  return { width, height: totalHeight, deviceMaxWidth };
}
