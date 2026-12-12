import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { playTime } from '../lib/note';
import { Icon } from './Icon';

interface RecordingPlayerProps {
  noteId: string;
  /** The caregiver's first name. */
  name: string;
}

/** Plays what the caregiver said. The recording is loaded only when somebody wants to hear it. */
export function RecordingPlayer({ noteId, name }: RecordingPlayerProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'ready' | 'loading' | 'playing' | 'failed'>('ready');
  const [at, setAt] = useState(0);
  const [length, setLength] = useState<number | null>(null);

  const isLoading = state === 'loading';
  useEffect(() => {
    if (!isLoading) return;
    const stop = new AbortController();
    api.noteRecording(noteId, stop.signal).then(
      (recording) => {
        if (!stop.signal.aborted) setUrl(URL.createObjectURL(recording));
      },
      () => {
        if (!stop.signal.aborted) setState('failed');
      },
    );
    return () => {
      stop.abort();
    };
  }, [isLoading, noteId]);
  useEffect(() => {
    if (!url) return;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [url]);

  const start = () => {
    audio.current?.play().catch(() => {
      setState('failed');
    });
  };
  const isPlaying = state === 'playing';

  return (
    <div className="border-t border-hair pt-4">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          aria-label={isPlaying ? 'Pause the recording' : `Play ${name}’s recording`}
          aria-busy={isLoading}
          disabled={isLoading}
          onClick={() => {
            if (isPlaying) audio.current?.pause();
            else if (url) start();
            else setState('loading');
          }}
          className="grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-ink text-white disabled:cursor-default disabled:opacity-60"
        >
          <Icon name={isPlaying ? 'pause' : 'play'} />
        </button>
        <input
          type="range"
          aria-label="Place in the recording"
          aria-valuetext={playTime(at)}
          min={0}
          max={length ?? 1}
          step={0.1}
          value={length === null ? 0 : at}
          disabled={length === null}
          onChange={(event) => {
            if (audio.current) audio.current.currentTime = Number(event.target.value);
          }}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-ink disabled:cursor-default"
        />
        <span className="w-20 flex-none text-right text-soft tabular-nums">
          {url ? (
            <>
              {playTime(at)}
              {length === null ? null : ` / ${playTime(length)}`}
            </>
          ) : isLoading ? (
            'Loading'
          ) : (
            'Recording'
          )}
        </span>
      </div>
      {state === 'failed' ? (
        <p role="alert" className="mt-1 text-alert">
          The recording could not be played. Try again.
        </p>
      ) : null}
      {url ? (
        <audio
          ref={audio}
          src={url}
          onCanPlay={() => {
            // Only the first time: it was loaded because somebody pressed play.
            if (isLoading) start();
          }}
          onLoadedMetadata={({ currentTarget: { duration } }) => {
            // Recordings from a browser do not say how long they are.
            setLength(Number.isFinite(duration) ? duration : null);
          }}
          onTimeUpdate={({ currentTarget }) => {
            setAt(currentTarget.currentTime);
          }}
          onPlay={() => {
            setState('playing');
          }}
          onPause={() => {
            setState('ready');
          }}
          onError={() => {
            setUrl(null);
            setState('failed');
          }}
        />
      ) : null}
    </div>
  );
}
