import React, { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

// pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

console.log("pdfjs version:", pdfjs.version);
console.log("workerSrc:", pdfjs.GlobalWorkerOptions.workerSrc);

interface PDFViewerProps {
  file: File | null;
}

import { savePdfWithMetadata } from "../utils/pdfUtils";
import type { Field } from "../utils/pdfUtils";

const PDFViewer: React.FC<PDFViewerProps> = ({ file }) => {
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.0);
  // no lazy page loading for now
  const [fields, setFields] = useState<Field[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [pdfDataUrl, setPdfDataUrl] = useState<string | null>(null);
  const [basePdfBytes, setBasePdfBytes] = useState<ArrayBuffer | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [dragging, setDragging] = useState<{
    id: string;
    startX: number;
    startY: number;
    initLeft: number;
    initTop: number;
    pointerId: number;
    pageRect: DOMRect;
  } | null>(null);
  const [resizing, setResizing] = useState<{
    id: string;
    startX: number;
    startY: number;
    initWidth: number;
    initHeight: number;
    pointerId: number;
    pageRect: DOMRect;
  } | null>(null);
  const GRID_SIZE = 20; // px grid
  const SNAP_TOLERANCE_PX = 8; // px tolerance for snapping
  const [guide, setGuide] = useState<{ page: number; leftPx: number; topPx: number; widthPx: number; heightPx: number; snapX?: number | null; snapY?: number | null } | null>(null);
  const isDraggingRef = useRef(false);

  // global pointer handlers to update dragging/resizing
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const { id, startX, startY, initLeft, initTop, pageRect } = dragging;
        const f = fields.find(x => x.id === id);
        if (!f) return;
        const rect = pageRect;
        const dx = (e.clientX - startX) / (rect.width || 1);
        const dy = (e.clientY - startY) / (rect.height || 1);
        let newLeft = Math.max(0, Math.min(1, initLeft + dx));
        let newTop = Math.max(0, Math.min(1, initTop + dy));

        // convert to px to compute snapping
        const leftPx = newLeft * rect.width;
        const topPx = newTop * rect.height;
        const widthPx = f.width * rect.width;
        const heightPx = f.height * rect.height;

        // possible snap targets (page edges and centers)
        const targetsX = [0, rect.width / 2, rect.width];
        const targetsY = [0, rect.height / 2, rect.height];

        // include other fields edges as snap targets
        fields.forEach((other) => {
          if (other.id === id || other.page !== f.page) return;
          const oLeft = other.left * rect.width;
          const oRight = oLeft + other.width * rect.width;
          const oCenter = oLeft + (other.width * rect.width) / 2;
          targetsX.push(oLeft, oRight, oCenter);
          const oTop = other.top * rect.height;
          const oBottom = oTop + other.height * rect.height;
          const oVCenter = oTop + (other.height * rect.height) / 2;
          targetsY.push(oTop, oBottom, oVCenter);
        });

        // grid snapping
        const GRID_SIZE = 20;
        const SNAP_TOLERANCE_PX = 8;

        let snapX: number | null = null;
        let snapY: number | null = null;

        // snap left edge and center and right edge against targetsX
        const candidatesX = [leftPx, leftPx + widthPx / 2, leftPx + widthPx];
        for (const c of candidatesX) {
          for (const t of targetsX) {
            if (Math.abs(c - t) <= SNAP_TOLERANCE_PX) {
              // compute adjustment to leftPx (align c to t)
              const delta = t - c;
              snapX = delta;
              break;
            }
          }
          if (snapX !== null) break;
        }

        // snap to grid
        const gridLeft = Math.round(leftPx / GRID_SIZE) * GRID_SIZE;
        if (Math.abs(leftPx - gridLeft) <= SNAP_TOLERANCE_PX) snapX = gridLeft - leftPx;

        // vertical snaps
        const candidatesY = [topPx, topPx + heightPx / 2, topPx + heightPx];
        for (const c of candidatesY) {
          for (const t of targetsY) {
            if (Math.abs(c - t) <= SNAP_TOLERANCE_PX) {
              const delta = t - c;
              snapY = delta;
              break;
            }
          }
          if (snapY !== null) break;
        }
        const gridTop = Math.round(topPx / GRID_SIZE) * GRID_SIZE;
        if (Math.abs(topPx - gridTop) <= SNAP_TOLERANCE_PX) snapY = gridTop - topPx;

        // apply snaps
        if (snapX !== null) {
          const adjustedLeftPx = leftPx + snapX;
          newLeft = adjustedLeftPx / rect.width;
        }
        if (snapY !== null) {
          const adjustedTopPx = topPx + snapY;
          newTop = adjustedTopPx / rect.height;
        }

        updateField(id, { left: newLeft, top: newTop });
        setGuide({ page: f.page, leftPx: newLeft * rect.width, topPx: newTop * rect.height, widthPx: widthPx, heightPx: heightPx, snapX, snapY });
      } else if (resizing) {
        const { id, startX, startY, initWidth, initHeight, pageRect } = resizing;
        const f = fields.find(x => x.id === id);
        if (!f) return;
        const rect = pageRect;
        const dx = (e.clientX - startX) / (rect.width || 1);
        const dy = (e.clientY - startY) / (rect.height || 1);
        let newW = Math.max(0.02, Math.min(1, initWidth + dx));
        let newH = Math.max(0.02, Math.min(1, initHeight + dy));

        const leftPx = f.left * rect.width;
        const topPx = f.top * rect.height;
        let widthPx = newW * rect.width;
        let heightPx = newH * rect.height;

        // snap width/height to grid and other field edges
        const gridW = Math.round(widthPx / GRID_SIZE) * GRID_SIZE;
        if (Math.abs(widthPx - gridW) <= SNAP_TOLERANCE_PX) {
          widthPx = gridW;
          newW = widthPx / rect.width;
        }
        const gridH = Math.round(heightPx / GRID_SIZE) * GRID_SIZE;
        if (Math.abs(heightPx - gridH) <= SNAP_TOLERANCE_PX) {
          heightPx = gridH;
          newH = heightPx / rect.height;
        }

        updateField(id, { width: newW, height: newH });
        setGuide({ page: f.page, leftPx: leftPx, topPx: topPx, widthPx: widthPx, heightPx: heightPx });
      }
    };

    const onPointerUp = () => {
      // clear dragging/resizing
      setDragging(null);
      setResizing(null);
      setGuide(null);
      // leave a short-lived flag to suppress the click event that follows a drag
      setTimeout(() => { isDraggingRef.current = false; }, 50);
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, [dragging, resizing, fields]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  };
  const zoomIn = () => setScale((prev) => Math.min(prev + 0.2, 3)); // max 3x
  const zoomOut = () => setScale((prev) => Math.max(prev - 0.2, 0.5)); // min 0.5x
  const resetZoom = () => setScale(1.0);

  useEffect(() => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
  }, []);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPdfDataUrl(url);
    // try to read embedded metadata
    (async () => {
      try {
        const arr = await file.arrayBuffer();
        // store original bytes so subsequent saves start from this base (so deleting a field before save will not preserve previous flattened pixels)
        setBasePdfBytes(arr.slice(0));
        const mod = await import('../utils/pdfUtils');
        const meta = await mod.extractMetadataFromPdf(arr);
        if (meta && Array.isArray(meta.fields)) {
          setFields(meta.fields as Field[]);
        }
      } catch (e) {
        // ignore
      }
    })();
    return () => {
      URL.revokeObjectURL(url);
      setPdfDataUrl(null);
    };
  }, [file]);

  // add a new field of given type on the first page center by default
  const addField = (type: Field['type']) => {
    const id = `f_${Date.now()}`;
    const f: Field = {
      id,
      page: 0,
      left: 0.1,
      top: 0.1,
      width: 0.3,
      height: 0.06,
      type,
      value: type === 'signature' ? null : ''
    };
    setFields((s) => [...s, f]);
    setSelectedFieldId(id);
  };

  const updateField = (id: string, patch: Partial<Field>) => {
    setFields((s) => s.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const onPageClick = (e: React.MouseEvent, pageIndex: number) => {
    // compute normalized coords relative to page div
    if (dragging || resizing) return; // ignore clicks while moving/resizing
    if (isDraggingRef.current) return; // ignore the click event directly after dragging
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height; // top-based
    if (selectedFieldId) {
      updateField(selectedFieldId, { page: pageIndex, left: Math.max(0, Math.min(1, x)), top: Math.max(0, Math.min(1, y)) });
    }
  };

  const exportPdf = async () => {
    if (!file) return;
    const bytes = basePdfBytes ?? await file.arrayBuffer();
    const out = await savePdfWithMetadata(bytes, fields);
  // trigger download
  const blob = new Blob([out as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name.replace(/\.pdf$/i, '') + '-signed.pdf';
    a.click();
    URL.revokeObjectURL(url);

    // also download metadata JSON for later editable loading
    const meta = { fields };
    const mb = new Blob([JSON.stringify(meta, null, 2)], { type: 'application/json' });
    const mu = URL.createObjectURL(mb);
    const ma = document.createElement('a');
    ma.href = mu;
    ma.download = file.name.replace(/\.pdf$/i, '') + '.metadata.json';
    ma.click();
    URL.revokeObjectURL(mu);
  };

  const startSignature = () => {
    setIsSigning(true);
    requestAnimationFrame(() => {
      const c = canvasRef.current;
      if (!c) return;
      c.width = 400;
      c.height = 150;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
    });
  };

  const finishSignature = () => {
    const c = canvasRef.current;
    if (!c || !selectedFieldId) {
      setIsSigning(false);
      return;
    }
    const dataUrl = c.toDataURL('image/png');
    updateField(selectedFieldId, { value: dataUrl });
    setIsSigning(false);
  };

  const clearSignature = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
  };

  return (
    <div className="flex flex-row space-x-4 w-full h-screen">
      <div className="w-1/4 p-4 space-y-4 bg-white rounded shadow">
        <div className="space-y-2">
          <button onClick={() => addField('text')} className="px-3 py-2 bg-blue-500 text-white rounded">Add Text</button>
          <button onClick={() => addField('name')} className="px-3 py-2 bg-green-500 text-white rounded">Add Name</button>
          <button onClick={() => addField('initial')} className="px-3 py-2 bg-yellow-500 text-white rounded">Add Initials</button>
          <button onClick={() => addField('signature')} className="px-3 py-2 bg-indigo-500 text-white rounded">Add Signature</button>
        </div>

        <div className="mt-3">
          <label className="font-semibold">Load Metadata (sidecar JSON)</label>
          <input type="file" accept="application/json,.json" onChange={async (e) => {
            const mf = e.target.files?.[0];
            if (!mf) return;
            try {
              const txt = await mf.text();
              const parsed = JSON.parse(txt);
              if (Array.isArray(parsed.fields)) {
                setFields(parsed.fields as Field[]);
              } else if (Array.isArray(parsed)) {
                setFields(parsed as Field[]);
              } else if (parsed && Array.isArray((parsed as any).fields)) {
                setFields((parsed as any).fields as Field[]);
              } else {
                alert('Metadata JSON does not contain a fields array');
              }
            } catch (err) {
              console.error(err);
              alert('Failed to parse metadata file');
            }
            // reset input so same file can be re-selected
            (e.target as HTMLInputElement).value = '';
          }} className="mt-1" />
        </div>

        <div>
          <h3 className="font-semibold">Fields</h3>
          <div className="space-y-2 mt-2">
            {fields.map((f) => (
              <div key={f.id} className={`p-2 border ${selectedFieldId === f.id ? 'border-blue-500' : 'border-gray-200'} rounded` }>
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-medium">{f.type} ({f.page + 1})</div>
                    <div className="text-sm text-gray-600">{f.left.toFixed(2)}, {f.top.toFixed(2)}</div>
                  </div>
                  <div className="space-x-2">
                    <button onClick={() => setSelectedFieldId(f.id)} className="px-2 py-1 bg-gray-200 rounded">Select</button>
                    <button onClick={() => {
                      setFields((s) => s.filter(x => x.id !== f.id));
                      // if deleting the currently selected id, clear selection and any drawn signature
                      if (selectedFieldId === f.id) {
                        setSelectedFieldId(null);
                        const c = canvasRef.current;
                        if (c) {
                          const ctx = c.getContext('2d');
                          if (ctx) ctx.clearRect(0, 0, c.width, c.height);
                        }
                      }
                    }} className="px-2 py-1 bg-red-200 rounded">Delete</button>
                  </div>
                </div>
                {selectedFieldId === f.id && (
                  <div className="mt-2 space-y-1">
                    {f.type === 'signature' ? (
                      <div>
                        <button onClick={startSignature} className="px-2 py-1 bg-indigo-600 text-white rounded">Sign</button>
                        <div className="mt-2">{f.value ? <img src={f.value as string} alt="sig" className="max-w-full h-12" /> : <div className="text-sm text-gray-500">No signature</div>}</div>
                      </div>
                    ) : (
                      <input value={String(f.value ?? '')} onChange={(e) => updateField(f.id, { value: e.target.value })} className="w-full border p-1 rounded" />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <button onClick={exportPdf} className="px-4 py-2 bg-blue-700 text-white rounded">Save PDF + Metadata</button>
        </div>
      </div>

        <div className="flex-1 overflow-y-auto flex flex-col items-center bg-white relative">
          {/* dotted alignment grid overlay (non-interactive) */}
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundSize: '40px 40px', backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)` }} />
        <div className="flex justify-center space-x-4 mb-4 sticky top-0 bg-white z-10 p-2 shadow w-full">
          <button onClick={zoomOut} className="px-4 py-2 bg-blue-500 text-white rounded">Zoom Out</button>
          <button onClick={resetZoom} className="px-4 py-2 bg-gray-500 text-white rounded">Reset</button>
          <button onClick={zoomIn} className="px-4 py-2 bg-blue-500 text-white rounded">Zoom In</button>
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col items-center w-full">
          {pdfDataUrl && (
            <Document file={pdfDataUrl} onLoadSuccess={onDocumentLoadSuccess}>
              {Array.from(new Array(numPages), (_, index) => {
                const pageNumber = index + 1;
                const pageFields = fields.filter(f => f.page === index);

                return (
                  <div
                    key={`page_${pageNumber}`}
                    data-page={pageNumber}
                    className="pdf-page-placeholder mb-6 flex justify-center relative"
                    style={{ minHeight: "600px", width: "100%" }}
                    onClick={(e) => onPageClick(e, index)}
                  >
                    <Page
                      pageNumber={pageNumber}
                      scale={scale}
                      renderTextLayer
                      renderAnnotationLayer
                    />

                    {/* guide overlay while dragging/resizing */}
                    {guide && guide.page === index && (
                      <>
                        <div style={{ position: 'absolute', left: `${guide.leftPx}px`, top: `${guide.topPx}px`, width: `${guide.widthPx}px`, height: `${guide.heightPx}px`, border: '1px dashed rgba(0,120,255,0.9)', pointerEvents: 'none', boxSizing: 'border-box' }} />
                        {/* snap lines */}
                        {typeof guide.snapX === 'number' && (
                          <div style={{ position: 'absolute', left: `${guide.leftPx + guide.snapX}px`, top: 0, bottom: 0, width: 1, background: 'rgba(255,64,64,0.9)', pointerEvents: 'none' }} />
                        )}
                        {typeof guide.snapY === 'number' && (
                          <div style={{ position: 'absolute', top: `${guide.topPx + guide.snapY}px`, left: 0, right: 0, height: 1, background: 'rgba(255,64,64,0.9)', pointerEvents: 'none' }} />
                        )}
                      </>
                    )}

                    {/* overlays for fields */}
                    {pageFields.map((pf) => (
                      <div key={pf.id}
                        onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setSelectedFieldId(pf.id); 
                          // begin drag from wrapper to ensure stable capture
                          const pageEl = (e.currentTarget as HTMLElement).closest('.pdf-page-placeholder') as HTMLElement | null;
                          const pageRect = pageEl ? pageEl.getBoundingClientRect() : new DOMRect();
                          const startX = e.clientX;
                          const startY = e.clientY;
                          isDraggingRef.current = true;
                          setDragging({ id: pf.id, startX, startY, initLeft: pf.left, initTop: pf.top, pointerId: e.pointerId, pageRect });
                          setGuide({ page: pf.page, leftPx: pf.left * (pageRect.width || 1), topPx: pf.top * (pageRect.height || 1), widthPx: pf.width * (pageRect.width || 1), heightPx: pf.height * (pageRect.height || 1) });
                        }}
                        style={{ position: 'absolute', pointerEvents: 'auto', left: `${pf.left * 100}%`, top: `${pf.top * 100}%`, width: `${pf.width * 100}%`, transform: 'translateY(0)', zIndex: 30, touchAction: 'none', userSelect: 'none' }}
                      >
                        <div
                          className={`relative ${selectedFieldId === pf.id ? 'outline outline-2 outline-blue-400' : ''}`}
                          style={{ cursor: 'move', zIndex: 31 }}
                        >
                          <div className={`border-2 ${selectedFieldId === pf.id ? 'border-blue-600' : 'border-dashed border-gray-400'} bg-white/90 p-1 rounded`} style={{ pointerEvents: 'auto' }}> 
                            {pf.type === 'signature' ? (
                              pf.value ? <img onDoubleClick={() => { setSelectedFieldId(pf.id); startSignature(); }} src={pf.value as string} alt="sig" style={{ maxWidth: '100%', height: pf.height * 600 }} /> : <div onDoubleClick={() => { setSelectedFieldId(pf.id); startSignature(); }} className="text-sm text-gray-500">[Signature]</div>
                            ) : (
                              selectedFieldId === pf.id ? (
                                <input autoFocus value={String(pf.value ?? '')} onPointerDown={(e)=>{ e.stopPropagation(); }} onChange={(e) => updateField(pf.id, { value: e.target.value })} className="w-full border p-1 rounded bg-transparent" />
                              ) : (
                                <div className="text-sm text-black">{pf.value}</div>
                              )
                            )}
                          </div>

                          {/* resize handle */}
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.currentTarget.setPointerCapture?.(e.pointerId);
                              const pageEl = (e.currentTarget as HTMLElement).closest('.pdf-page-placeholder') as HTMLElement | null;
                              const pageRect = pageEl ? pageEl.getBoundingClientRect() : new DOMRect();
                              const startX = e.clientX;
                              const startY = e.clientY;
                              isDraggingRef.current = true;
                              setResizing({ id: pf.id, startX, startY, initWidth: pf.width, initHeight: pf.height, pointerId: e.pointerId, pageRect });
                              setGuide({ page: pf.page, leftPx: pf.left * (pageRect.width || 1), topPx: pf.top * (pageRect.height || 1), widthPx: pf.width * (pageRect.width || 1), heightPx: pf.height * (pageRect.height || 1) });
                            }}
                            style={{ position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, background: 'white', border: '1px solid #cbd5e1', cursor: 'nwse-resize', zIndex: 32 }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </Document>
          )}
        </div>
      </div>

      {/* signature modal */}
      {isSigning && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white p-4 rounded shadow">
            <canvas ref={canvasRef} className="border" style={{ width: 400, height: 150, touchAction: 'none' }} onPointerDown={(e) => {
              const c = canvasRef.current; if (!c) return; const rect = c.getBoundingClientRect(); const ctx = c.getContext('2d'); if (!ctx) return; ctx.beginPath(); ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top); (c as any).isDrawing = true;
            }} onPointerMove={(e) => {
              const c = canvasRef.current; if (!c || !(c as any).isDrawing) return; const rect = c.getBoundingClientRect(); const ctx = c.getContext('2d'); if (!ctx) return; ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top); ctx.stroke();
            }} onPointerUp={() => { const c = canvasRef.current; if (c) (c as any).isDrawing = false; }} />
            <div className="mt-2 flex space-x-2">
              <button onClick={finishSignature} className="px-3 py-1 bg-green-500 text-white rounded">Done</button>
              <button onClick={() => { clearSignature(); }} className="px-3 py-1 bg-gray-300 rounded">Clear</button>
              <button onClick={() => setIsSigning(false)} className="px-3 py-1 bg-red-300 rounded">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PDFViewer;
