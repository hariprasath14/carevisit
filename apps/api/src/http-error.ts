import type { z } from 'zod';

/** An error that is safe to show to the person who made the request. */
export class HttpError extends Error {
  readonly status: number;
  /** More fields for the answer. */
  readonly details: object;

  constructor(status: number, message: string, details: object = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

/** Checks what came in with a request. Use this for every body and query. */
export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new HttpError(400, 'Something in the request is missing or wrong');
  return result.data;
}
