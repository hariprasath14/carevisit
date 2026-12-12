import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/** Where recordings are kept. A folder for now; S3 when the app is online. */
export interface AudioStore {
  save: (key: string, bytes: Buffer) => Promise<void>;
  read: (key: string) => Promise<Buffer>;
}

/** Keeps recordings in a private folder. Keys are made by the server, never by the phone. */
export function createFolderStore(folder: string): AudioStore {
  return {
    save: async (key, bytes) => {
      const file = join(folder, key);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
    },
    read: (key) => readFile(join(folder, key)),
  };
}

export type AudioKind = 'm4a' | 'webm';

/** Looks at the first bytes, because the type a sender gives can be wrong. */
export function audioKind(bytes: Buffer): AudioKind | null {
  if (bytes.subarray(4, 8).toString('latin1') === 'ftyp') return 'm4a';
  if (bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm';
  return null;
}
