/**
 * Built-in site shape generator for demo / roadshow mode.
 *
 * Generates common site boundary polygons programmatically so that
 * no PDF import is needed.
 */

import type { SiteInput, SiteShapeType } from "../types.js";

/**
 * Generate a site with a built-in geometric shape.
 *
 * @param shape  - "rectangle", "right_triangle", or "equilateral_triangle"
 * @param width  - Site width in mm (user-provided).
 * @param height - Site height in mm (user-provided).
 * @returns A SiteInput ready for the layout engine.
 */
export function generateSiteShape(
  shape: SiteShapeType,
  width: number,
  height: number
): SiteInput {
  if (width <= 0 || height <= 0) {
    throw new Error(
      `Site dimensions must be positive: width=${width}, height=${height}`
    );
  }

  switch (shape) {
    case "rectangle":
      return {
        width,
        height,
        boundary: [
          { x: 0, y: 0 },
          { x: width, y: 0 },
          { x: width, y: height },
          { x: 0, y: height },
        ],
      };

    case "right_triangle":
      // Right angle at the origin (bottom-left corner).
      //
      //   (0,h)
      //     |\
      //     | \
      //     |  \
      //     |___\
      //   (0,0) (w,0)
      return {
        width,
        height,
        boundary: [
          { x: 0, y: 0 },
          { x: width, y: 0 },
          { x: 0, y: height },
        ],
      };

    case "equilateral_triangle":
      // Equilateral triangle with base along the bottom.
      // The user-provided width is the base length.
      // Height of equilateral triangle = (√3 / 2) × side.
      // We use the actual equilateral height, ignoring the user height param.
      {
        const eqHeight = (Math.sqrt(3) / 2) * width;
        //
        //        (w/2, h)
        //          /\
        //         /  \
        //        /    \
        //       /______\
        //    (0,0)    (w,0)
        return {
          width,
          height: eqHeight,
          boundary: [
            { x: 0, y: 0 },
            { x: width, y: 0 },
            { x: width / 2, y: eqHeight },
          ],
        };
      }

    default: {
      const _exhaustive: never = shape;
      throw new Error(`Unknown site shape: ${_exhaustive}`);
    }
  }
}
