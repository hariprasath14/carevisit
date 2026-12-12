import { ApiError } from '@carevisit/shared';

interface LoadProblemProps {
  error: Error;
  /** What could not be loaded, as a sentence. */
  text: string;
  onRetry: () => void;
}

/** Shown in place of something that did not load. */
export function LoadProblem({ error, text, onRetry }: LoadProblemProps) {
  const offline = error instanceof ApiError && error.status === null;
  return (
    <div role="alert">
      <p>{offline ? 'CareVisit can’t be reached.' : text}</p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-11 cursor-pointer font-medium underline underline-offset-4"
      >
        Try again
      </button>
    </div>
  );
}
