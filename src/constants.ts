/**
 * Shared constants for the layout generator.
 */

/** Corridor / aisle width in millimeters. */
export const CORRIDOR_WIDTH = 1200;

/**
 * Regex for parsing device PDF filenames.
 *
 * Expected format: `[182x340mm]_BOH_water boiler.pdf`
 * Groups:
 *   1 — width  (e.g. "182")
 *   2 — height (e.g. "340")
 *   3 — name   (e.g. "BOH_water boiler")
 */
export const FILENAME_REGEX = /^\[(\d+)x(\d+)mm\]_(.+)\.pdf$/i;

/** PDF user-space units per inch (standard). */
export const PDF_UNITS_PER_INCH = 72;

/** Millimeters per inch. */
export const MM_PER_INCH = 25.4;
