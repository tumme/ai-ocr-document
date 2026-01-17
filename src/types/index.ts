export interface OCRResult {
  markdown?: string;
  json?: unknown;
  stats?: {
    ocrTime: number;
    aiTime: number;
    totalTime: number;
    usage?: {
      total_tokens: number;
      prompt_tokens?: number;
      completion_tokens?: number;
    };
  };
}
