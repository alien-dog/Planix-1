/**
 * Scan a folder of device PDFs, parse each filename for dimensions
 * and extract the vector outline from each PDF.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type { DeviceSpec, Polygon } from "../types.js";
import { parseFilename } from "./parseFilename.js";
import { parsePdfShape } from "./parsePdfShape.js";

/**
 * Scale a normalized outline (origin at 0,0 in PDF coords) to fit
 * within the declared device dimensions in mm.
 */
function scaleOutlineToMm(
  outline: Polygon,
  targetWidth: number,
  targetHeight: number
): Polygon {
  if (outline.length === 0) return outline;

  // Find current extent
  let maxX = 0;
  let maxY = 0;
  for (const p of outline) {
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const scaleX = maxX > 0 ? targetWidth / maxX : 1;
  const scaleY = maxY > 0 ? targetHeight / maxY : 1;

  return outline.map((p) => ({
    x: p.x * scaleX,
    y: p.y * scaleY,
  }));
}

/**
 * Load all device PDFs from a directory.
 *
 * Only files ending in `.pdf` (case-insensitive) are considered.
 * Files whose names do not match the expected pattern are skipped
 * with a warning.
 *
 * Results are sorted alphabetically by filename for determinism.
 *
 * @param dirPath - Absolute or relative path to the equipment folder.
 * @returns Array of DeviceSpec objects.
 */
export async function loadEquipmentFolder(
  dirPath: string
): Promise<DeviceSpec[]> {
  const resolvedDir = path.resolve(dirPath);

  if (!fs.existsSync(resolvedDir)) {
    throw new Error(`Equipment folder does not exist: ${resolvedDir}`);
  }

  const entries = fs
    .readdirSync(resolvedDir)
    .filter((f) => f.toLowerCase().endsWith(".pdf"))
    .sort(); // deterministic ordering

  const devices: DeviceSpec[] = [];

  for (const filename of entries) {
    let parsed;
    try {
      parsed = parseFilename(filename);
    } catch {
      console.warn(`[loadEquipmentFolder] Skipping file: ${filename}`);
      continue;
    }

    const pdfPath = path.join(resolvedDir, filename);
    const rawOutline = await parsePdfShape(pdfPath);

    // Scale the PDF-extracted outline to the declared mm dimensions
    const outline = scaleOutlineToMm(rawOutline, parsed.width, parsed.height);

    devices.push({
      name: parsed.name,
      width: parsed.width,
      height: parsed.height,
      pdfPath,
      outline,
    });
  }

  return devices;
}
