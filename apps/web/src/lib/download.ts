import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@carevisit/shared';
import { say } from './message';

interface Download {
  name: string;
  load: () => Promise<Blob>;
}

/** Saves a file from the API on this computer. A plain link could not send the sign-in. */
export const useDownload = () =>
  useMutation({
    mutationFn: ({ load }: Download) => load(),
    onSuccess: (file, { name }) => {
      const address = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = address;
      link.download = name;
      link.click();
      // Some browsers start reading the file a moment later.
      setTimeout(() => {
        URL.revokeObjectURL(address);
      }, 60_000);
    },
    onError: (error) => {
      const offline = error instanceof ApiError && error.status === null;
      say(offline ? 'CareVisit can’t be reached.' : 'The file could not be downloaded.');
    },
  });
