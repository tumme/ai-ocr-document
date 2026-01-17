"use client";

import { cn } from "@/lib/utils";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { OCRResult } from "@/types";
import { Clock, Zap, Cpu } from "lucide-react";

interface ResultsPanelProps {
  data: OCRResult | null;
  isProcessing: boolean;
}

export default function ResultsPanel({ data, isProcessing }: ResultsPanelProps) {
  const [activeTab, setActiveTab] = useState<'markdown' | 'json'>('markdown');

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Tabs */}
      <div className="flex items-center border-b border-zinc-200">
        <div
          onClick={() => setActiveTab('markdown')}
          className={cn(
            "px-6 py-3 text-sm font-medium cursor-pointer transition-colors border-b-2",
            activeTab === 'markdown'
              ? "border-blue-500 text-blue-600 bg-blue-50/30"
              : "border-transparent text-zinc-500 hover:bg-zinc-50"
          )}
        >
          Markdown
        </div>
        <div
          onClick={() => setActiveTab('json')}
          className={cn(
            "px-6 py-3 text-sm font-medium cursor-pointer transition-colors border-b-2",
            activeTab === 'json'
              ? "border-blue-500 text-blue-600 bg-blue-50/30"
              : "border-transparent text-zinc-500 hover:bg-zinc-50"
          )}
        >
          JSON
        </div>
        <div className="flex-1" />
      </div>

      {/* Content Area */}
      <div className="flex-1 p-8 overflow-auto flex flex-col">
        <div className="flex-1">
          {isProcessing ? (
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 bg-zinc-200 rounded animate-pulse" />
                <div className="text-zinc-500 animate-pulse font-medium">Parsing, please wait...</div>
              </div>
              <div className="space-y-4">
                <div className="h-8 w-[15%] bg-zinc-100 rounded animate-pulse" />
                <div className="h-4 w-full bg-zinc-100 rounded-full animate-pulse" />
                <div className="h-4 w-full bg-zinc-100 rounded-full animate-pulse" />
                <div className="h-4 w-full bg-zinc-100 rounded-full animate-pulse" />
                <div className="h-4 w-full bg-zinc-100 rounded-full animate-pulse" />
                <div className="h-4 w-full bg-zinc-100 rounded-full animate-pulse" />
                <div className="h-4 w-[80%] bg-zinc-100 rounded-full animate-pulse" />
              </div>
            </div>
          ) : data ? (
            <div className="max-w-none">
              {activeTab === 'markdown' ? (
                <div className="prose prose-zinc prose-sm">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {typeof data.markdown === 'string'
                      ? data.markdown
                      : typeof data === 'string'
                        ? data
                        : "No summary available"}
                  </ReactMarkdown>
                </div>
              ) : (
                <pre className="bg-zinc-50 p-4 rounded-lg border border-zinc-200 text-zinc-800 text-sm overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(data.json || data, null, 2)}
                </pre>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-zinc-400 italic">
              No data extracted yet
            </div>
          )}
        </div>

        {data?.stats && (
          <div className="mt-8 pt-6 border-t border-zinc-100 flex items-center justify-between text-[14px] font-medium text-zinc-400">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5" title="OCR/Text Extraction Time">
                <Clock className="h-3 w-3 text-blue-400" />
                <span>OCR: {data.stats?.ocrTime ? (data.stats.ocrTime / 1000).toFixed(1) : "0.0"}s</span>
              </div>
              <div className="flex items-center gap-1.5" title="AI Inference Time">
                <Zap className="h-3 w-3 text-amber-400" />
                <span>AI: {data.stats?.aiTime ? (data.stats.aiTime / 1000).toFixed(1) : "0.0"}s</span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5" title="Tokens used by LM Studio">
                <Cpu className="h-3 w-3 text-indigo-400" />
                <span>{data.stats.usage?.total_tokens || 0} tokens</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer / Status */}
      <div className="px-4 py-1.5 border-t border-zinc-100 flex justify-between items-center bg-zinc-50/50">
        <span className="text-[10px] text-zinc-400 font-medium">
          {data ? `Complete (${data.stats?.totalTime ? (data.stats.totalTime / 1000).toFixed(1) : "0.0"}s)` : ""}
        </span>
        <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
          LM Studio - Invoice Schema
        </span>
      </div>
    </div>
  );
}
