import { useState, useCallback } from "react";
import { Upload, FileText, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface UploadZoneProps {
  onUpload: (file: File) => void;
  isProcessing: boolean;
}

export default function UploadZone({ onUpload, isProcessing }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      if (droppedFile.type === "application/pdf" || droppedFile.type.startsWith("image/")) {
        setFile(droppedFile);
        onUpload(droppedFile);
      }
    }
  }, [onUpload]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
       if (selectedFile.type === "application/pdf" || selectedFile.type.startsWith("image/")) {
        setFile(selectedFile);
        onUpload(selectedFile);
      }
    }
  }, [onUpload]);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div
        className={cn(
          "relative group cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-300",
          isDragging ? "border-blue-500 bg-blue-50" : "border-zinc-200 bg-zinc-50 hover:border-zinc-300 hover:bg-zinc-100/50",
          isProcessing && "pointer-events-none opacity-80"
        )}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        <input
          type="file"
          className="absolute inset-0 z-10 cursor-pointer opacity-0"
          accept=".pdf,image/jpeg,image/png,image/webp"
          onChange={handleChange}
          disabled={isProcessing}
        />

        <div className="relative z-0 flex flex-col items-center justify-center p-12 text-center">
          <div className={cn(
            "mb-6 flex h-16 w-16 items-center justify-center rounded-2xl transition-all duration-500 shadow-sm",
            isDragging ? "scale-110 bg-blue-500 text-white" : "bg-white text-zinc-400 group-hover:bg-blue-500 group-hover:text-white group-hover:scale-110"
          )}>
            {isProcessing ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : file ? (
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            ) : (
              <Upload className="h-8 w-8" />
            )}
          </div>

          <h3 className="mb-2 text-xl font-semibold text-zinc-900">
            {isProcessing ? "Processing Document..." : file ? file.name : "Upload Document"}
          </h3>
          <p className="text-sm text-zinc-500">
            {isProcessing ? "Our AI is extracting data..." : "Drag and drop your file here, or click to browse"}
          </p>

          <div className="mt-8 flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-zinc-500 border border-zinc-200 shadow-sm">
            <FileText className="h-3 w-3" />
            PDF, JPG, PNG supported
          </div>
        </div>

        {isProcessing && (
          <div
            className="absolute bottom-0 left-0 h-1 bg-blue-500"
            style={{ width: "100%" }}
          />
        )}
      </div>
    </div>
  );
}
