import { useMessage } from '../lib/message';

/** The short message at the bottom of the page. Screen readers read it out. */
export function Message() {
  const message = useMessage();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-6 z-30 flex justify-center"
    >
      {message ? (
        <p className="rounded-2xl bg-ink px-5 py-3 font-medium text-white">{message.text}</p>
      ) : null}
    </div>
  );
}
