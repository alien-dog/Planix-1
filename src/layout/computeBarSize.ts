/**
 * Compute the overall bar zone dimensions from front and back row devices.
 *
 * Bar width  = max(sum of front widths, sum of back widths)
 * Bar depth  = front_row_depth + corridor + back_row_depth
 */

import { CORRIDOR_WIDTH } from "../constants.js";
import type { DeviceSpec, BarSize } from "../types.js";

/**
 * @param frontDevices - Customer-side devices (front row).
 * @param backDevices  - Staff-side devices (back row).
 */
export function computeBarSize(
  frontDevices: DeviceSpec[],
  backDevices: DeviceSpec[]
): BarSize {
  if (frontDevices.length === 0 && backDevices.length === 0) {
    throw new Error("Bar must have at least one device.");
  }

  const frontWidthSum = frontDevices.reduce((s, d) => s + d.width, 0);
  const backWidthSum = backDevices.reduce((s, d) => s + d.width, 0);

  const frontRowDepth =
    frontDevices.length > 0
      ? Math.max(...frontDevices.map((d) => d.height))
      : 0;

  const backRowDepth =
    backDevices.length > 0
      ? Math.max(...backDevices.map((d) => d.height))
      : 0;

  const width = Math.max(frontWidthSum, backWidthSum);
  const depth = frontRowDepth + CORRIDOR_WIDTH + backRowDepth;

  return { width, depth, frontRowDepth, backRowDepth };
}
