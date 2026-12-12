import type { Recording } from '@carevisit/shared';

/** In a browser a recording is kept in memory, and is webm instead of m4a. */
export async function readRecording(uri: string): Promise<Recording> {
  const res = await fetch(uri);
  return { bytes: await res.arrayBuffer(), type: 'audio/webm' };
}

export function deleteRecording(uri: string): void {
  URL.revokeObjectURL(uri);
}
