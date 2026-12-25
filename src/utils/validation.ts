import type { ZodError } from 'zod';

export function getValidationReasons(
  error: ZodError,
): string[] {
  return [
    ...new Set(
      error.issues.map((issue) =>
        String(issue.path[0]).replace(
          /[A-Z]/g,
          (letter) => `_${letter.toLowerCase()}`,
        ),
      ),
    ),
  ];
}