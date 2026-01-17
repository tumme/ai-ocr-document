"use client";

import { useState } from "react";
import UploadZone from "@/components/UploadZone";
import PDFViewer from "@/components/DocumentViewer";
import ResultsPanel from "@/components/ResultsPanel";
import { OCRResult } from "@/types";

export default function Home() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<OCRResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<string>("auto");
  const [selectedModel, setSelectedModel] = useState<string>("qwen/qwen3-vl-2b");

  const handleUpload = async (uploadedFile: File) => {
    setFile(uploadedFile);
    setIsProcessing(true);
    setError(null);
    setResults(null);

    const formData = new FormData();
    formData.append("file", uploadedFile);
    formData.append("doc_type", docType);
    formData.append("model", selectedModel);

    try {
      const response = await fetch("/api/process", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to process invoice");
      }

      const data = await response.json();
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResults(null);
    setError(null);
    setIsProcessing(false);
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-white overflow-hidden">
      {!file ? (
        <div className="flex-1 flex flex-col items-center justify-center p-4">
          <div className="mb-12 text-center">
            <h1
              className="mb-4 text-5xl font-extrabold tracking-tight text-zinc-900 md:text-6xl"
            >
              Smart Invoice Analysis
            </h1>
          </div>

          <div className="mb-6 w-full max-w-md mx-auto">
            <label className="block text-sm font-medium text-zinc-700 mb-2 text-center">
              Select AI Model
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "qwen/qwen3-vl-2b", label: "Qwen3-VL 2B" },
                { id: "zai-org/glm-4.6v-flash", label: "GLM-4V Flash" }
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  className={`px-4 py-2 text-xs font-medium rounded-lg border transition-all ${selectedModel === m.id
                    ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                    : "bg-white text-zinc-600 border-zinc-200 hover:border-purple-300 hover:bg-purple-50"
                    }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-8 w-full max-w-md mx-auto">
            <label className="block text-sm font-medium text-zinc-700 mb-2 text-center">
              Select Document Type
            </label>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {[
                { id: "auto", label: "Auto" },
                { id: "invoice", label: "Invoice" },
                { id: "passport", label: "Passport" },
                { id: "citizen_id", label: "Citizen ID" },
                { id: "dbd", label: "DBD Cert" }
              ].map((type) => (
                <button
                  key={type.id}
                  onClick={() => setDocType(type.id)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg border transition-all ${docType === type.id
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-white text-zinc-600 border-zinc-200 hover:border-blue-300 hover:bg-blue-50"
                    }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          <UploadZone onUpload={handleUpload} isProcessing={isProcessing} />
          {error && (
            <div className="mt-8 text-red-500 bg-red-50 px-4 py-2 rounded-lg border border-red-100">
              {error}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-1/2 h-full">
            <PDFViewer file={file} onNewUpload={handleReset} />
          </div>
          <div className="w-1/2 h-full">
            <ResultsPanel data={results} isProcessing={isProcessing} />
          </div>
        </div>
      )
      }
    </div >
  );
}
