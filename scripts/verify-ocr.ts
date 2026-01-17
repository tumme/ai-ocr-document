import * as pdfjs from "pdfjs-dist";
import { createCanvas } from "@napi-rs/canvas";
import Tesseract from "tesseract.js";
import path from "path";
import fs from "fs";

// Mock environment for Node.js
if (!pdfjs.GlobalWorkerOptions.workerSrc) {
  const workerPath = path.join(process.cwd(), "node_modules", "pdfjs-dist", "build", "pdf.worker.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = workerPath;
}

async function extractTextFromImage(buffer: Buffer): Promise<string> {
  const { data: { text } } = await Tesseract.recognize(buffer, 'eng');
  return text;
}

async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  const data = new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  let fullText = "";

  console.log(`PDF loaded: ${pdfDoc.numPages} pages`);

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => "str" in item ? item.str : "")
      .join(" ");

    if (pageText.trim().length < 50) {
      console.log(`Page ${i} appears to be a scan. Performing OCR...`);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = createCanvas(viewport.width, viewport.height);
      const context = canvas.getContext("2d");

      await page.render({
        canvasContext: context as any,
        viewport: viewport,
      }).promise;

      const imageBuffer = canvas.toBuffer("image/jpeg");
      const ocrText = await extractTextFromImage(imageBuffer);
      fullText += `\n--- Page ${i} (OCR) ---\n${ocrText}\n`;
    } else {
      console.log(`Page ${i} extracted text directly.`);
      fullText += `\n--- Page ${i} ---\n${pageText}\n`;
    }
  }

  return fullText;
}

// Simple check if libraries load correctly
console.log("Checking if libraries load correctly...");
console.log("pdfjs version:", pdfjs.version);
console.log("createCanvas type:", typeof createCanvas);

try {
  console.log("Attempting to create a canvas...");
  const canvas = createCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "red";
  ctx.fillRect(0, 0, 100, 100);
  const buffer = canvas.toBuffer("image/png");
  console.log("Successfully created canvas and generated buffer of size:", buffer.length);
} catch (err) {
  console.error("FAILED to create canvas or generate buffer:", err);
  process.exit(1);
}

console.log("Verification script completed successfully.");
