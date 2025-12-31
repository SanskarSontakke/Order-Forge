export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  image?: string;
  isStreaming?: boolean;
  timestamp: number;
}

export interface AnalysisState {
  isAnalyzing: boolean;
  error: string | null;
}