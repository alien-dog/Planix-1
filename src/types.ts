/**
 * Core type definitions for the coffee shop layout generator.
 */

// ---------------------------------------------------------------------------
// Geometry primitives
// ---------------------------------------------------------------------------

/** A 2D point in millimeters. */
export interface Point {
  x: number;
  y: number;
}

/** A polygon represented as an ordered list of vertices (mm). */
export type Polygon = Point[];

// ---------------------------------------------------------------------------
// Device / Equipment
// ---------------------------------------------------------------------------

/** A device specification parsed from a PDF file. */
export interface DeviceSpec {
  /** Human-readable name extracted from the filename. */
  name: string;
  /** Bounding width in mm (from filename). */
  width: number;
  /** Bounding height in mm (from filename). */
  height: number;
  /** Path to the source PDF file. */
  pdfPath: string;
  /** Vector outline extracted from the PDF, normalized to origin (0,0). */
  outline: Polygon;
}

/** The three equipment groups that make up the back-of-house. */
export interface EquipmentLibrary {
  bar_front_devices: DeviceSpec[];
  bar_back_devices: DeviceSpec[];
  kitchen_devices: DeviceSpec[];
}

// ---------------------------------------------------------------------------
// Site
// ---------------------------------------------------------------------------

/** Site information — boundary shape + real-world dimensions. */
export interface SiteInput {
  /** Real-world width in mm (user-provided). */
  width: number;
  /** Real-world height in mm (user-provided). */
  height: number;
  /** Boundary polygon in mm coordinates. */
  boundary: Polygon;
}

// ---------------------------------------------------------------------------
// Zone
// ---------------------------------------------------------------------------

/** A rectangular zone in the layout. */
export interface ZoneRect {
  type: "kitchen" | "bar" | "seating";
  x: number;
  y: number;
  width: number;
  height: number;
}

// ---------------------------------------------------------------------------
// Placed device
// ---------------------------------------------------------------------------

/** A device that has been positioned in the layout. */
export interface PlacedDevice {
  name: string;
  /** Bounding-box origin x (for hit-testing / sidebar display). */
  x: number;
  /** Bounding-box origin y. */
  y: number;
  /** Bounding-box width (= deviceWidth when rotation is 0). */
  width: number;
  /** Bounding-box height (= deviceHeight when rotation is 0). */
  height: number;
  /** Original outline (origin-normalized). */
  outline: Polygon;
  /** Outline translated (and rotated) to the placed position. */
  placedOutline: Polygon;
  /** Filesystem path to the source PDF (server-side). */
  pdfPath: string;
  /** HTTP URL to the PDF file (set by server before sending to client). */
  pdfUrl?: string;
  /** Rotation angle in radians (wall angle). 0 = axis-aligned. */
  rotation?: number;
  /** Original (un-rotated) device width in mm. */
  deviceWidth?: number;
  /** Original (un-rotated) device height in mm. */
  deviceHeight?: number;
  /** Device origin point on the wall (world coords). Only set for rotated devices. */
  wallOrigin?: Point;
}

// ---------------------------------------------------------------------------
// Layout result
// ---------------------------------------------------------------------------

/** The complete layout output. */
export interface Layout {
  site: SiteInput;
  zones: ZoneRect[];
  devices: PlacedDevice[];
}

// ---------------------------------------------------------------------------
// Intermediate computation results
// ---------------------------------------------------------------------------

export interface BarSize {
  width: number;
  depth: number;
  frontRowDepth: number;
  backRowDepth: number;
}

export interface KitchenSize {
  /** Horizontal extent: max(device.width) + corridor (1200mm). */
  width: number;
  /** Vertical extent: sum(device.height). */
  height: number;
  /** Widest single device in the kitchen. */
  deviceMaxWidth: number;
}

// ---------------------------------------------------------------------------
// Site shape generator
// ---------------------------------------------------------------------------

export type SiteShapeType = "rectangle" | "right_triangle" | "equilateral_triangle";
