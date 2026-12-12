import { cutNote, type ConfirmedNote, type OfficeNote } from '@carevisit/shared';
import { firstName } from '../lib/board';
import { languageNames, noteFacts, whenSaved } from '../lib/note';
import { useNow } from '../lib/use-now';
import { Icon } from './Icon';
import { Fact, Heading } from './PanelParts';
import { RecordingPlayer } from './RecordingPlayer';

interface NoteSectionProps {
  note: OfficeNote;
  caregiver: string;
  timeZone: string;
}

/** The caregiver's note about the visit. Until they save it, the office sees only that it is there. */
export function NoteSection({ note, caregiver, timeZone }: NoteSectionProps) {
  return (
    <>
      <Heading>Visit note</Heading>
      {note.status === 'draft' ? (
        <p className="text-soft">{firstName(caregiver)} has not confirmed the note yet.</p>
      ) : (
        <Note note={note} timeZone={timeZone} />
      )}
    </>
  );
}

function Note({ note, timeZone }: { note: ConfirmedNote; timeZone: string }) {
  const now = useNow();
  return (
    <>
      <EnglishNote note={note} className="text-[17px]" />
      <p className="mt-2 mb-4 text-soft">
        Saved by {note.confirmedBy}, {whenSaved(timeZone, note.confirmedAt, now)}
      </p>
      <dl>
        {noteFacts(note).map((fact) => (
          <Fact key={fact.name} name={fact.name}>
            {fact.value}
          </Fact>
        ))}
      </dl>
      <OriginalNote note={note} />
    </>
  );
}

/** The note in English, with what is worrying marked. */
export function EnglishNote({ note, className }: { note: ConfirmedNote; className: string }) {
  const worries = note.concerns.map(({ englishText }) => englishText);
  return (
    <p className={`leading-[1.6] whitespace-pre-line ${className}`}>
      {cutNote(note.englishNote, worries).map(({ text, isWorry }, i) =>
        isWorry ? (
          <mark key={i} className="bg-worry text-ink">
            {text}
          </mark>
        ) : (
          <span key={i}>{text}</span>
        ),
      )}
    </p>
  );
}

/** What the caregiver really said: the words, to open, and the recording. */
export function OriginalNote({ note }: { note: ConfirmedNote }) {
  const { id, language, transcript, changedNote } = note;
  const name = firstName(note.confirmedBy);
  return (
    <>
      <details className="group border-t border-hair">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
          What {name} said{language === 'en-US' ? '' : `, in ${languageNames[language]}`}
          <span className="transition-transform group-open:rotate-90">
            <Icon name="right" size={18} />
          </span>
        </summary>
        <p lang={language} className="pb-4 leading-[1.7] whitespace-pre-line">
          {transcript}
        </p>
        {changedNote ? (
          <>
            <p className="text-soft">{name} then changed it to:</p>
            <p lang={language} className="pt-1 pb-4 leading-[1.7] whitespace-pre-line">
              {changedNote}
            </p>
          </>
        ) : null}
      </details>
      {note.hasRecording ? <RecordingPlayer key={id} noteId={id} name={name} /> : null}
    </>
  );
}
