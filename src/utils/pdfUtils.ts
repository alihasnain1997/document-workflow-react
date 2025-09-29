
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export type Field = {
  id: string;
  page: number; // 0-based
  left: number; // normalized 0..1 (percentage of page width)
  top: number; // normalized 0..1 (percentage of page height) (distance from top)
  width: number; // normalized
  height: number; // normalized
  type: 'text' | 'name' | 'initial' | 'signature';
  value?: string | null; // for text fields plain text; for signature fields dataURL
};

/**
 * Take original PDF bytes and a metadata object containing fields (positions as normalized percentages),
 * flatten text and signature images into the PDF and return new pdf bytes.
 */
export async function savePdfWithMetadata(originalPdfBytes: ArrayBuffer, fields: Field[]) {
  const pdfDoc = await PDFDocument.load(originalPdfBytes);

  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();

  for (const f of fields) {
    const page = pages[f.page];
    if (!page) continue;
    const pw = page.getWidth();
    const ph = page.getHeight();

    const w = f.width * pw;
    const h = f.height * ph;
    const x = f.left * pw;
    // convert top-based normalized to pdf-lib bottom-based y coordinate
    const y = ph - f.top * ph - h;

    if (f.type === 'signature' && typeof f.value === 'string' && f.value.startsWith('data:')) {
      // embed signature png (expect dataURL)
      const res = await fetch(f.value);
      const blob = await res.arrayBuffer();
      try {
        const img = await pdfDoc.embedPng(new Uint8Array(blob));
        page.drawImage(img, { x, y, width: w, height: h });
      } catch (e) {
        // try jpg
        const img = await pdfDoc.embedJpg(new Uint8Array(blob));
        page.drawImage(img, { x, y, width: w, height: h });
      }
    } else if (f.type === 'text' || f.type === 'name' || f.type === 'initial') {
      const text = typeof f.value === 'string' ? f.value : '';
      const fontSize = Math.max(8, Math.min(24, Math.floor(h * 0.6)));
      page.drawText(text, {
        x: x + 4,
        y: y + h / 2 - fontSize / 2,
        size: fontSize,
        font: helvetica,
        color: rgb(0, 0, 0),
      });
    }
  }

  const out = await pdfDoc.save();
  // attach metadata JSON so the PDF contains the field definitions for later rehydration
  try {
    const pdfDoc2 = await PDFDocument.load(out);
    const metadata = JSON.stringify({ fields });
    pdfDoc2.attach(metadata, 'document-metadata.json', { mimeType: 'application/json' });
    const final = await pdfDoc2.save();
    return final;
  } catch (e) {
    // fallback to returning out
    return out;
  }
}

export async function attachMetadataToPdf(originalPdfBytes: ArrayBuffer, metadataObj: object) {
  const pdfDoc = await PDFDocument.load(originalPdfBytes);
  const metadata = JSON.stringify(metadataObj || {});
  pdfDoc.attach(metadata, 'document-metadata.json', { mimeType: 'application/json' });
  return await pdfDoc.save();
}

export async function extractMetadataFromPdf(pdfBytes: ArrayBuffer) {
  try {
    const pdfDoc = await PDFDocument.load(pdfBytes);
    // pdf-lib doesn't expose a typed API for attachments; try runtime method
    const anyDoc = pdfDoc as any;
    if (typeof anyDoc.getAttachments === 'function') {
      const atts = anyDoc.getAttachments() || {};
      if (atts['document-metadata.json']) {
        const content = atts['document-metadata.json'].content;
        try {
          return JSON.parse(content.toString());
        } catch (e) {
          return null;
        }
      }
      // try any attachment which parses as JSON
      for (const k of Object.keys(atts)) {
        try {
          return JSON.parse(atts[k].content.toString());
        } catch (e) {
          continue;
        }
      }
    }
  } catch (e) {
    return null;
  }
  return null;
}

export async function bytesFromFile(file: File) {
  return new Uint8Array(await file.arrayBuffer());
}

