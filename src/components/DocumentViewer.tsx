"use client";

import { useState, useEffect, useRef } from "react";
import * as pdfjs from "pdfjs-dist";
import { ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Maximize2, Layers, Plus } from "lucide-react";

// Initialize worker using a CDN version matching the installed package
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`;

interface RenderTask {
  promise: Promise<void>;
  cancel: () => void;
}

interface DocumentViewerProps {
  file: File;
  onNewUpload: () => void;
}

export default function DocumentViewer({ file, onNewUpload }: DocumentViewerProps) {
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [imageBitmap, setImageBitmap] = useState<ImageBitmap | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [showSidebar, setShowSidebar] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const fitToContainer = (contentWidth: number, contentHeight: number) => {
    if (containerRef.current) {
      const containerHeight = containerRef.current.clientHeight - 80;
      const containerWidth = containerRef.current.clientWidth - 80;

      console.log(`fitToContainer: content=${contentWidth}x${contentHeight}, container=${containerWidth}x${containerHeight}`);

      if (containerHeight > 0 && containerWidth > 0) {
        const scaleHeight = containerHeight / contentHeight;
        const scaleWidth = containerWidth / contentWidth;
        // Default to a reasonable fit, max 1.2
        const newScale = Math.min(scaleHeight, scaleWidth, 1.2);
        console.log(`fitToContainer: setting scale to ${newScale}`);
        setScale(newScale);
      } else {
        console.warn("fitToContainer: container has no dimensions, using fallback 0.8");
        setScale(0.8);
      }
    } else {
      // Fallback when container is not ready
      console.warn("fitToContainer: no container ref, using fallback 0.8");
      setScale(0.8);
    }
  };

  // Load Document (PDF or Image)
  useEffect(() => {
    const loadDocument = async () => {
      setLoading(true);
      setPdf(null);
      setImageBitmap(null);
      setImageUrl(null);
      setRenderError(null);
      setThumbnails([]);
      setNumPages(0);
      setCurrentPage(1);

      try {
        // Detect file type using MIME type or file extension as fallback
        const fileName = file.name?.toLowerCase() || "";
        const isPdf = file.type === "application/pdf" || fileName.endsWith(".pdf");
        const isImage = file.type.startsWith("image/") || 
          /\.(png|jpg|jpeg|gif|webp|bmp|svg)$/i.test(fileName);

        console.log(`Loading document: ${file.name}, type: ${file.type}, isPdf: ${isPdf}, isImage: ${isImage}`);

        // Handle PDF
        if (isPdf) {
          const arrayBuffer = await file.arrayBuffer();
          const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
          
          // Add better error handling for loading task
          try {
            const pdfDoc = await loadingTask.promise;
            setPdf(pdfDoc);
            setNumPages(pdfDoc.numPages);

            // Initial auto-scale calculation
            const page = await pdfDoc.getPage(1);
            const viewport = page.getViewport({ scale: 1 });
            
            // Delay fit to ensure container has dimensions
            requestAnimationFrame(() => {
              fitToContainer(viewport.width, viewport.height);
            });

            // Generate thumbnails (asyncly to not block)
            const generateThumbs = async () => {
              const thumbs: string[] = [];
              for (let i = 1; i <= Math.min(pdfDoc.numPages, 10); i++) { // Cap at 10 for performance
                try {
                  const page = await pdfDoc.getPage(i);
                  const viewport = page.getViewport({ scale: 0.2 });
                  const canvas = document.createElement("canvas");
                  const context = canvas.getContext("2d");
                  canvas.height = viewport.height;
                  canvas.width = viewport.width;
                  await page.render({ canvasContext: context!, viewport }).promise;
                  thumbs.push(canvas.toDataURL());
                } catch (err) {
                  console.warn(`Thumb generation failed for page ${i}`, err);
                }
              }
              setThumbnails(thumbs);
            };
            generateThumbs();
          } catch (err: unknown) {
            const error = err as Error;
            console.error("PDF loading failed:", error);
            setRenderError(`Failed to load PDF: ${error.message || "Unknown error"}`);
          }

        } 
        // Handle Image
        else if (isImage) {
          try {
            const url = URL.createObjectURL(file);
            setImageUrl(url);
            
            const bitmap = await createImageBitmap(file);
            setImageBitmap(bitmap);
            setNumPages(1);

            // Delay fit to ensure container has dimensions
            requestAnimationFrame(() => {
              fitToContainer(bitmap.width, bitmap.height);
            });
            
            // Generate thumbnail
            const canvas = document.createElement("canvas");
            const thumbScale = 200 / bitmap.width; // Fixed thumbnail width
            canvas.width = 200;
            canvas.height = bitmap.height * thumbScale;
            const ctx = canvas.getContext("2d");
            ctx?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            setThumbnails([canvas.toDataURL()]);
          } catch (err: unknown) {
            const error = err as Error;
            console.error("Image loading failed:", error);
            setRenderError(`Failed to load image: ${error.message || "Unknown error"}`);
          }
        } else {
          setRenderError("Unsupported file format. Please upload a PDF or an image.");
        }
        
        setLoading(false);
      } catch (error: unknown) {
        const err = error as Error;
        console.error("Critical error loading document:", err);
        setRenderError(`Critical error: ${err.message}`);
        setLoading(false);
      }
    };

    loadDocument();
  }, [file]);

  // Handle Resize for Auto Scale (Only initial)
  useEffect(() => {
    if ((!pdf && !imageBitmap) || !containerRef.current) return;

    const observer = new ResizeObserver(() => {
      // Logic to refit if strictly needed, currently relies on initial load fit
      // We can implement smarter resize logic here if needed
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [pdf, imageBitmap]);

  // Render content to canvas
  useEffect(() => {
    const render = async () => {
      if (!canvasRef.current) {
        console.log("Render: canvas ref not ready");
        return;
      }
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");
      if (!context) {
        console.log("Render: could not get 2d context");
        return;
      }

      console.log(`Render: pdf=${!!pdf}, imageBitmap=${!!imageBitmap}, scale=${scale}, page=${currentPage}`);

      // Render PDF Page
      if (pdf) {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
        }

        try {
          const page = await pdf.getPage(currentPage);
          const viewport = page.getViewport({ scale });
          
          console.log(`Rendering PDF page ${currentPage} at ${viewport.width}x${viewport.height}`);
          
          canvas.height = viewport.height;
          canvas.width = viewport.width;

          const renderContext = {
            canvasContext: context,
            viewport: viewport,
          };

          const renderTask = page.render(renderContext);
          renderTaskRef.current = renderTask;
          await renderTask.promise;
          console.log("PDF page rendered successfully");
        } catch (error: unknown) {
             // Basic error check for cancellation
             if (error && typeof error === 'object' && 'name' in error && error.name !== 'RenderingCancelledException') {
               console.error("Error rendering page:", error);
             }
        }
      } 
      // Render Image
      else if (imageBitmap) {
        canvas.width = imageBitmap.width * scale;
        canvas.height = imageBitmap.height * scale;
        context.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);
        console.log(`Image rendered at ${canvas.width}x${canvas.height}`);
      }
    };
    render();
  }, [pdf, imageBitmap, currentPage, scale]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-zinc-50 border-r border-zinc-200">
        <div className="h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
        <div className="text-zinc-500 font-medium animate-pulse text-sm">Loading document...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#fcfcfc] border-r border-zinc-200 select-none">
      {/* Professional Viewer Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-zinc-200 z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={onNewUpload}
            title="New Upload"
            className="p-1.5 rounded-lg border border-zinc-200 bg-white text-blue-600 shadow-sm hover:bg-blue-50 hover:border-blue-200 transition-all flex items-center gap-1.5 px-3"
          >
            <Plus className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-wider">New</span>
          </button>

          <div className="h-4 w-[1px] bg-zinc-200 mx-1" />

          <button
            onClick={() => setShowSidebar(!showSidebar)}
            title="Toggle Sidebar"
            disabled={numPages <= 1}
            className={`p-1.5 rounded-lg transition-all ${showSidebar ? 'bg-blue-50 text-blue-600 shadow-inner' : 'hover:bg-zinc-100 text-zinc-600'} ${numPages <= 1 ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Layers className="h-4 w-4" />
          </button>

          {numPages > 1 && (
            <>
              <div className="h-4 w-[1px] bg-zinc-200 mx-1" />
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage <= 1}
                  className="p-1 px-1.5 hover:bg-zinc-100 rounded text-zinc-600 transition-colors disabled:opacity-20 flex items-center gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 px-3 py-1 bg-zinc-50 border border-zinc-200 rounded-md text-sm">
                  <input
                    type="text"
                    value={currentPage}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (val > 0 && val <= numPages) setCurrentPage(val);
                    }}
                    className="w-4 bg-transparent text-center font-bold focus:outline-none text-zinc-700"
                  />
                  <span className="text-zinc-400 font-medium">/ {numPages}</span>
                </div>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, numPages))}
                  disabled={currentPage >= numPages}
                  className="p-1 px-1.5 hover:bg-zinc-100 rounded text-zinc-600 transition-colors disabled:opacity-20"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}

          <div className="h-4 w-[1px] bg-zinc-200 mx-1" />

          <div className="flex items-center gap-1 bg-zinc-50 rounded-lg p-0.5 border border-zinc-100">
            <button
              onClick={() => setScale(prev => Math.max(prev - 0.1, 0.1))} // Allow smaller zoom
              className="p-1.5 hover:bg-white hover:shadow-sm rounded-md transition-all text-zinc-600"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <div className="w-14 text-center text-xs font-bold text-zinc-600">
              {Math.round(scale * 100)}%
            </div>
            <button
              onClick={() => setScale(prev => Math.min(prev + 0.1, 5.0))}
              className="p-1.5 hover:bg-white hover:shadow-sm rounded-md transition-all text-zinc-600"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-zinc-400">
          <div className="text-[10px] uppercase font-bold tracking-wider mr-2 hidden sm:block">
            {pdf ? "PDF Viewer" : "Image Viewer"}
          </div>
          <button className="p-1.5 hover:bg-zinc-100 rounded-lg transition-colors text-zinc-600">
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar thumbnails */}
        {showSidebar && numPages > 1 && (
          <div className="w-48 bg-zinc-50 border-r border-zinc-200 overflow-y-auto p-4 space-y-5 animate-in slide-in-from-left duration-300">
            {thumbnails.length > 0 ? thumbnails.map((thumb, idx) => (
              <div
                key={idx}
                onClick={() => setCurrentPage(idx + 1)}
                className={`cursor-pointer group relative rounded-lg border-2 transition-all p-1.5 bg-white shadow-sm ${currentPage === idx + 1
                  ? 'border-blue-500 shadow-blue-100 ring-2 ring-blue-100'
                  : 'border-transparent hover:border-zinc-300'
                  }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb} alt={`Page ${idx + 1}`} className="w-full h-auto rounded border border-zinc-100" />
                <div className="mt-1.5 text-center text-[10px] font-bold text-zinc-400 group-hover:text-blue-500 transition-colors">
                  PAGE {idx + 1}
                </div>
              </div>
            )) : (
              // Skeletal/Placeholder thumbs
              Array.from({ length: Math.min(numPages, 3) }).map((_, i) => (
                <div key={i} className="aspect-[1/1.4] w-full bg-zinc-200 rounded animate-pulse" />
              ))
            )}
          </div>
        )}

        {/* Main Content Area */}
        <div ref={containerRef} className="flex-1 w-full h-full overflow-auto bg-[#f0f0f2] flex justify-center selection:bg-none relative">
          {renderError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-zinc-50 z-20">
              <div className="text-red-500 font-bold mb-2">Rendering Error</div>
              <div className="text-zinc-600 max-w-md">{renderError}</div>
              <button 
                onClick={onNewUpload}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium"
              >
                Try Again
              </button>
            </div>
          )}

          <div className="flex flex-col items-center py-12 px-8">
            <div className="bg-white shadow-[0_20px_50px_rgba(0,0,0,0.15)] rounded-sm border border-zinc-200 overflow-hidden transition-all duration-200 ring-1 ring-zinc-300">
              {pdf ? (
                <canvas ref={canvasRef} className="block" />
              ) : imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img 
                  src={imageUrl} 
                  alt="Preview" 
                  style={{ 
                    width: imageBitmap ? `${imageBitmap.width * scale}px` : 'auto',
                    height: imageBitmap ? `${imageBitmap.height * scale}px` : 'auto',
                    display: 'block'
                  }} 
                />
              ) : (
                <div className="w-[400px] h-[600px] flex items-center justify-center text-zinc-400 italic">
                  No preview available
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
