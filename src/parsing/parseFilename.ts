/**
 * Parse a device PDF filename to extract dimensions and device name.
 *
 * Expected format: `[182x340mm]_BOH_water boiler.pdf`
 *   -> { width: 182, height: 340, name: "BOH_water boiler" }
 */

import { FILENAME_REGEX } from "../constants.js";

export interface ParsedFilename {
  /** Device width in mm. */
  width: number;
  /** Device height in mm. */
  height: number;
  /** Human-readable device name. */
  name: string;
}

/**
 * Parse dimensions and name from a device PDF filename.
 *
 * @param filename - The PDF filename (basename, not full path).
 * @returns Parsed width, height, and name.
 * @throws If the filename does not match the expected pattern.
 */
export function parseFilename(filename: string): ParsedFilename {
  const match = filename.match(FILENAME_REGEX);
  if (!match) {
    throw new Error(
      `Filename does not match expected pattern [WxHmm]_name.pdf: "${filename}"`
    );
  }

  const width = parseInt(match[1], 10);
  const height = parseInt(match[2], 10);
  const name = match[3].trim();

  if (width <= 0 || height <= 0) {
    throw new Error(
      `Invalid dimensions in filename "${filename}": width=${width}, height=${height}`
    );
  }

  return { width, height, name };
}
