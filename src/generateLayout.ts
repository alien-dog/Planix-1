/**
 * Top-level orchestrator — combines all steps to produce a Layout.
 *
 * Supports two site input modes:
 *   1. PDF mode:  parse a site PDF for shape, scale to user dimensions.
 *   2. Demo mode: generate a built-in shape (rectangle / right_triangle / equilateral_triangle).
 *
 * For equilateral triangles the layout strategy differs:
 *   • Bar along the BOTTOM wall (horizontal, from x = 0).
 *   • Kitchen along the LEFT sloped wall, devices rotated to hug the slope.
 *   • Seating in the remaining interior.
 */

import type {
  Layout,
  SiteInput,
  SiteShapeType,
  EquipmentLibrary,
  Point,
  PlacedDevice,
  ZoneRect,
} from "./types.js";
import { loadEquipmentFolder } from "./parsing/loadEquipmentFolder.js";
import { parseSitePdf } from "./parsing/parseSitePdf.js";
import { generateSiteShape } from "./parsing/siteShapeGenerator.js";
import { computeBarSize } from "./layout/computeBarSize.js";
import { computeKitchenSize } from "./layout/computeKitchenSize.js";
import { generateZones } from "./layout/generateZones.js";
import { layoutBarDevices } from "./layout/layoutBarDevices.js";
import { layoutKitchenDevices } from "./layout/layoutKitchenDevices.js";
import {
  layoutDevicesAlongWall,
  computeWallStartOffset,
} from "./layout/layoutDevicesAlongWall.js";
import { collisionCheck } from "./collision/collisionCheck.js";

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/**
 * Compute the slope (Δx / Δy) of the left wall of the site.
 * For a vertical wall the slope is 0; for a sloped wall (e.g. equilateral
 * triangle) it is positive.
 */
function computeLeftWallSlope(boundary: Point[]): number {
  const blIdx = boundary.findIndex((p) => p.x === 0 && p.y === 0);
  if (blIdx === -1) return 0;
  const prevIdx = (blIdx - 1 + boundary.length) % boundary.length;
  const upper = boundary[prevIdx];
  if (upper.y <= 0) return 0;
  return upper.x / upper.y;
}

/**
 * Find the left-wall segment of the site: from (0,0) to the upper vertex.
 */
function getLeftWall(boundary: Point[]): { start: Point; end: Point } | null {
  const blIdx = boundary.findIndex((p) => p.x === 0 && p.y === 0);
  if (blIdx === -1) return null;
  const prevIdx = (blIdx - 1 + boundary.length) % boundary.length;
  return { start: boundary[blIdx], end: boundary[prevIdx] };
}

// ---------------------------------------------------------------------------
// Configuration types
// ---------------------------------------------------------------------------

export interface EquipmentPaths {
  barFrontDir: string;
  barBackDir: string;
  kitchenDir: string;
}

export interface SiteConfigPdf {
  mode: "pdf";
  pdfPath: string;
  width: number;
  height: number;
}

export interface SiteConfigDemo {
  mode: "demo";
  shape: SiteShapeType;
  width: number;
  height: number;
}

export type SiteConfig = SiteConfigPdf | SiteConfigDemo;

export interface GenerateLayoutConfig {
  equipment: EquipmentPaths;
  site: SiteConfig;
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

export async function generateLayout(
  config: GenerateLayoutConfig
): Promise<Layout> {
  // ---- Step 1: Load equipment from PDF folders ----
  const [barFrontDevices, barBackDevices, kitchenDevices] = await Promise.all([
    loadEquipmentFolder(config.equipment.barFrontDir),
    loadEquipmentFolder(config.equipment.barBackDir),
    loadEquipmentFolder(config.equipment.kitchenDir),
  ]);

  const equipment: EquipmentLibrary = {
    bar_front_devices: barFrontDevices,
    bar_back_devices: barBackDevices,
    kitchen_devices: kitchenDevices,
  };

  // ---- Step 2: Resolve site input ----
  let site: SiteInput;
  if (config.site.mode === "pdf") {
    site = await parseSitePdf(config.site.pdfPath, {
      width: config.site.width,
      height: config.site.height,
    });
  } else {
    site = generateSiteShape(
      config.site.shape,
      config.site.width,
      config.site.height
    );
  }

  // ---- Step 3: Compute zone sizes ----
  const barSize = computeBarSize(
    equipment.bar_front_devices,
    equipment.bar_back_devices
  );

  // Detect if this is an equilateral triangle (left wall is sloped)
  const isEquilateral =
    config.site.mode === "demo" &&
    config.site.shape === "equilateral_triangle";

  if (isEquilateral) {
    return generateEquilateralLayout(site, equipment, barSize);
  }

  // ---- Standard L-shaped layout (rectangle / right_triangle) ----
  const leftWallSlope = computeLeftWallSlope(site.boundary);
  const kitchenSize = computeKitchenSize(
    equipment.kitchen_devices,
    leftWallSlope
  );

  const zones = generateZones(site, kitchenSize, barSize);

  const kitchenZone = zones.find((z) => z.type === "kitchen")!;
  const barZone = zones.find((z) => z.type === "bar")!;

  const placedBarDevices = layoutBarDevices(
    equipment.bar_front_devices,
    equipment.bar_back_devices,
    barSize,
    { x: barZone.x, y: barZone.y }
  );

  const placedKitchenDevices = layoutKitchenDevices(
    equipment.kitchen_devices,
    kitchenSize,
    { x: kitchenZone.x, y: kitchenZone.y },
    leftWallSlope
  );

  const allDevices = [...placedKitchenDevices, ...placedBarDevices];

  // Collision check
  const collisions = collisionCheck(allDevices);
  if (collisions.length > 0) {
    const details = collisions
      .map((c) => `  ${c.deviceA} <-> ${c.deviceB}`)
      .join("\n");
    throw new Error(`Collision detected between devices:\n${details}`);
  }

  return { site, zones, devices: allDevices };
}

// ---------------------------------------------------------------------------
// Equilateral-triangle-specific layout
// ---------------------------------------------------------------------------

/**
 * Generate layout for an equilateral triangle site.
 *
 * L-shaped BOH:
 *   • Bar along the BOTTOM wall (y = 0), starting at x = 0.
 *   • Kitchen along the LEFT sloped wall, rotated to hug the slope,
 *     starting above the bar zone so they don't overlap.
 *
 *          apex
 *          /\
 *         /  \
 *        / S  \       S = seating
 *       /      \
 *      / K      \     K = kitchen (rotated along left wall)
 *     /  K       \
 *    /   K        \
 *   /___B_B_B______\  B = bar (along bottom wall)
 */
function generateEquilateralLayout(
  site: SiteInput,
  equipment: EquipmentLibrary,
  barSize: ReturnType<typeof computeBarSize>
): Layout {
  // ---- Bar: along bottom wall, offset right so devices stay inside ----
  // The equilateral triangle's left wall is sloped: at height y, the
  // minimum x is  y × (W/2) / H  =  y × leftSlope.
  // The bar's tallest point is y = barSize.depth (top of front row).
  // So the bar must start at  x ≥ barSize.depth × leftSlope.
  const leftSlope = (site.width / 2) / site.height; // Δx / Δy
  const barStartX = Math.ceil(barSize.depth * leftSlope);

  // Also check that bar fits before the right wall
  const rightMargin = site.width - barSize.depth * leftSlope;
  if (barStartX + barSize.width > rightMargin) {
    console.warn(
      `Warning: bar width (${barSize.width}mm) does not fit inside ` +
        `equilateral triangle at bar depth ${barSize.depth}mm.`
    );
  }

  const placedBarDevices = layoutBarDevices(
    equipment.bar_front_devices,
    equipment.bar_back_devices,
    barSize,
    { x: barStartX, y: 0 }
  );

  // ---- Kitchen: along left sloped wall ----
  const leftWall = getLeftWall(site.boundary);
  if (!leftWall) {
    throw new Error("Cannot find left wall for equilateral triangle.");
  }

  const wallAngle = Math.atan2(
    leftWall.end.y - leftWall.start.y,
    leftWall.end.x - leftWall.start.x
  );

  // Maximum device width determines how far into the interior devices extend.
  const maxKitchenDeviceWidth = Math.max(
    ...equipment.kitchen_devices.map((d) => d.width)
  );

  // Start offset: kitchen must begin above the bar zone.
  const startOffset = computeWallStartOffset(
    wallAngle,
    leftWall.start.y,
    maxKitchenDeviceWidth,
    barSize.depth // devices must clear the bar zone's top edge
  );

  const placedKitchenDevices = layoutDevicesAlongWall(
    equipment.kitchen_devices,
    leftWall.start,
    leftWall.end,
    startOffset
  );

  const allDevices: PlacedDevice[] = [
    ...placedKitchenDevices,
    ...placedBarDevices,
  ];

  // ---- Build zones (bounding boxes, approximate for non-rectangular zones) ----

  // Bar zone
  const barZone: ZoneRect = {
    type: "bar",
    x: barStartX,
    y: 0,
    width: barSize.width,
    height: barSize.depth,
  };

  // Kitchen zone — derive bounding box from placed devices
  let kitchenZone: ZoneRect;
  if (placedKitchenDevices.length > 0) {
    const allKX = placedKitchenDevices.flatMap((d) =>
      d.placedOutline.map((p) => p.x)
    );
    const allKY = placedKitchenDevices.flatMap((d) =>
      d.placedOutline.map((p) => p.y)
    );
    kitchenZone = {
      type: "kitchen",
      x: Math.min(...allKX),
      y: Math.min(...allKY),
      width: Math.max(...allKX) - Math.min(...allKX),
      height: Math.max(...allKY) - Math.min(...allKY),
    };
  } else {
    kitchenZone = { type: "kitchen", x: 0, y: 0, width: 0, height: 0 };
  }

  // Seating zone — above the tallest BOH zone
  const bohMaxY = Math.max(
    barZone.y + barZone.height,
    kitchenZone.y + kitchenZone.height
  );
  const seatingZone: ZoneRect = {
    type: "seating",
    x: 0,
    y: bohMaxY,
    width: site.width,
    height: Math.max(0, site.height - bohMaxY),
  };

  const zones = [kitchenZone, barZone, seatingZone];

  // Collision check
  const collisions = collisionCheck(allDevices);
  if (collisions.length > 0) {
    const details = collisions
      .map((c) => `  ${c.deviceA} <-> ${c.deviceB}`)
      .join("\n");
    console.warn(`Warning: Collision detected:\n${details}`);
  }

  return { site, zones, devices: allDevices };
}
