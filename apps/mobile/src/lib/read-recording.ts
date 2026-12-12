import { File } from 'expo-file-system';
import type { Recording } from '@carevisit/shared';

/** Reads a recording from the phone's storage, ready to send. */
export async function readRecording(uri: string): Promise<Recording> {
  return { bytes: await new File(uri).arrayBuffer(), type: 'audio/mp4' };
}

export function deleteRecording(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    // The phone clears this folder by itself when it needs the space.
  }
}
