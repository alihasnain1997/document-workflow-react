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

const PDFViewer: React.FC<PDFViewerProps> = ({ file }) => {
  const [numPages, setNumPages] = useState<number>(0);
  // const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1]));

  const observer = useRef<IntersectionObserver | null>(null);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  };
  const zoomIn = () => setScale((prev) => Math.min(prev + 0.2, 3)); // max 3x
  const zoomOut = () => setScale((prev) => Math.max(prev - 0.2, 0.5)); // min 0.5x
  const resetZoom = () => setScale(0.5);

  useEffect(() => {
    observer.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageNumber = parseInt(
              entry.target.getAttribute("data-page") || "0"
            );
            if (pageNumber > 0) {
              setVisiblePages((prev) => new Set(prev).add(pageNumber));
            }
          }
        });
      },
      { rootMargin: "200px 0px", threshold: 0.1 } // load a bit before visible
    );
  }, []);

  useEffect(() => {
    const observerInstance = observer.current;
    const targets = document.querySelectorAll(".pdf-page-placeholder");
    targets.forEach((t) => observerInstance?.observe(t));
    return () => {
      targets.forEach((t) => observerInstance?.unobserve(t));
    };
  }, [numPages]);

  return (
    <div className="flex flex-col items-center bg-white p-4 rounded shadow-md w-full h-screen overflow-y-auto">
      <div className="flex justify-center space-x-4 mb-4 sticky top-0 bg-white z-10 p-2 shadow">
        <button
          onClick={zoomOut}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Zoom Out
        </button>
        <button
          onClick={resetZoom}
          className="px-4 py-2 bg-gray-500 text-white rounded"
        >
          Reset
        </button>
        <button
          onClick={zoomIn}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Zoom In
        </button>
      </div>

        <div className="flex-1 overflow-y-auto flex flex-col items-center">
        <Document file={file} onLoadSuccess={onDocumentLoadSuccess}>
          {Array.from(new Array(numPages), (_, index) => {
            const pageNumber = index + 1;
            const isVisible = visiblePages.has(pageNumber);

            return (
              <div
                key={`page_${pageNumber}`}
                data-page={pageNumber}
                className="pdf-page-placeholder mb-6 flex justify-center"
                style={{ minHeight: "600px", width: "100%" }}
              >
                {isVisible ? (
                  <Page
                    pageNumber={pageNumber}
                    scale={scale}
                    renderTextLayer
                    renderAnnotationLayer
                  />
                ) : (
                  <div className="text-gray-400">Loading page {pageNumber}...</div>
                )}
              </div>
            );
          })}
        </Document>
      </div>
    </div>
  );
};

export default PDFViewer;
