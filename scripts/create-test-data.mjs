/**
 * Generate minimal test PDF files for demo purposes.
 *
 * Creates three equipment folders with simple rectangular device PDFs
 * whose filenames contain the dimension pattern [WxHmm]_name.pdf.
 *
 * Each PDF contains a single rectangle path representing the device outline.
 */

import * as fs from "node:fs";
import * as path from "node:path";

// ---------------------------------------------------------------------------
// Minimal PDF generator (rectangle only)
// ---------------------------------------------------------------------------

/**
 * Create a minimal valid PDF containing a single filled rectangle.
 * width/height in PDF points (1pt = 1/72 inch).
 */
function createRectPdf(widthPt, heightPt) {
  // Stream: draw a rectangle
  const stream = `0 0 ${widthPt} ${heightPt} re f`;
  const streamBytes = Buffer.from(stream, "utf-8");

  const objects = [];
  let objNum = 1;

  // 1: Catalog
  const catalogNum = objNum++;
  objects.push(`${catalogNum} 0 obj\n<< /Type /Catalog /Pages ${catalogNum + 1} 0 R >>\nendobj`);

  // 2: Pages
  const pagesNum = objNum++;
  objects.push(`${pagesNum} 0 obj\n<< /Type /Pages /Kids [${pagesNum + 1} 0 R] /Count 1 >>\nendobj`);

  // 3: Page
  const pageNum = objNum++;
  const contentsNum = pageNum + 1;
  objects.push(
    `${pageNum} 0 obj\n<< /Type /Page /Parent ${pagesNum} 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Contents ${contentsNum} 0 R >>\nendobj`
  );

  // 4: Contents stream
  const streamNum = objNum++;
  objects.push(
    `${streamNum} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream\nendobj`
  );

  // Build PDF
  let pdf = "%PDF-1.4\n";
  const offsets = [];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf-8"));
    pdf += obj + "\n";
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf-8");
  pdf += "xref\n";
  pdf += `0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }

  pdf += "trailer\n";
  pdf += `<< /Size ${objects.length + 1} /Root ${1} 0 R >>\n`;
  pdf += "startxref\n";
  pdf += `${xrefOffset}\n`;
  pdf += "%%EOF\n";

  return Buffer.from(pdf, "utf-8");
}

// ---------------------------------------------------------------------------
// Test data definition
// ---------------------------------------------------------------------------

/** Convert mm to PDF points. */
const mmToPt = (mm) => (mm / 25.4) * 72;

const testData = {
  bar_front: [
    { name: "FOH_espresso machine", width: 800, height: 600 },
    { name: "FOH_grinder", width: 400, height: 350 },
    { name: "FOH_POS terminal", width: 500, height: 400 },
  ],
  bar_back: [
    { name: "BOH_undercounter fridge", width: 600, height: 500 },
    { name: "BOH_ice machine", width: 500, height: 450 },
    { name: "BOH_blender station", width: 400, height: 350 },
  ],
  kitchen: [
    { name: "BOH_water boiler", width: 182, height: 340 },
    { name: "BOH_oven", width: 900, height: 750 },
    { name: "BOH_prep table", width: 1200, height: 600 },
    { name: "BOH_sink", width: 600, height: 500 },
  ],
};

// ---------------------------------------------------------------------------
// Write files
// ---------------------------------------------------------------------------

const dataDir = path.resolve("data");

for (const [folder, devices] of Object.entries(testData)) {
  const dir = path.join(dataDir, folder);
  fs.mkdirSync(dir, { recursive: true });

  for (const dev of devices) {
    const filename = `[${dev.width}x${dev.height}mm]_${dev.name}.pdf`;
    const pdfBuf = createRectPdf(mmToPt(dev.width), mmToPt(dev.height));
    fs.writeFileSync(path.join(dir, filename), pdfBuf);
    console.log(`  Created: ${folder}/${filename}`);
  }
}

console.log("\nTest data created in ./data/");
