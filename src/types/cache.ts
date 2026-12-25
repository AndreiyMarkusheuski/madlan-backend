export interface Cache {
    get(key: string): Promise<string | null>;
  
    set(
      key: string,
      value: string,
      ttlSeconds: number,
    ): Promise<void>;
  
    setIfAbsent(
      key: string,
      value: string,
      ttlSeconds: number,
    ): Promise<boolean>;
  
    delete(key: string): Promise<void>;
  }