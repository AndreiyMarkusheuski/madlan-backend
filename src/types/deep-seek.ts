export type Request = (
    url: string,
    init: RequestInit,
  ) => Promise<Response>;
  
  export interface DeepSeekOptions {
    key: string;
    model: string;
    request?: Request;
    timeoutMs?: number;
  }
  
  export interface DeepSeekMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
  }
  
  export interface CompletionOptions {
    messages: readonly DeepSeekMessage[];
    maxTokens: number;
  }