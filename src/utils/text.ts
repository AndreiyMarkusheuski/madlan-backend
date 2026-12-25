export function clean(value: string): string {
    return value
      .normalize('NFC')
      .trim()
      .replace(/\s+/gu, ' ');
  }
  
  export function optional(value: string): string | null {
    return clean(value) || null;
  }