export const clean = (value: string) => value.normalize('NFC').trim().replace(/\s+/gu, ' ');
export const optional = (value: string) => clean(value) || null;
