import { spokenLanguageSchema, type NoteProblem } from '@carevisit/shared';
import type { Db } from '../db';
import type { AudioStore } from './audio-store';
import type { NoteWriter, Transcriber } from './services';
import { BadNoteError, writeNote } from './write-note';

export interface NoteTools {
  audio: AudioStore;
  transcriber: Transcriber;
  writer: NoteWriter;
}

/**
 * Turns one recording into a draft note. Throws when a service failed and trying later may help.
 * On the last try it saves the failure instead, so the caregiver is told.
 */
export async function processNote(
  db: Db,
  { audio, transcriber, writer }: NoteTools,
  noteId: string,
  isLastTry: boolean,
): Promise<void> {
  // Finished notes are left alone, so a job that runs twice cannot change one.
  const { count } = await db.careNote.updateMany({
    where: { id: noteId, progress: { in: ['waiting', 'working'] } },
    data: { progress: 'working' },
  });
  const note = count === 1 ? await db.careNote.findUnique({ where: { id: noteId } }) : null;
  if (!note?.audioKey) return;
  const where = { agencyId_id: { agencyId: note.agencyId, id: note.id } };
  const fail = (problem: NoteProblem) =>
    db.careNote.update({ where, data: { progress: 'failed', problem } });

  try {
    const language = spokenLanguageSchema.parse(note.language);
    let { transcript } = note;
    if (transcript === null) {
      const fileName = note.audioKey.slice(note.audioKey.lastIndexOf('/') + 1);
      transcript = await transcriber.transcribe(
        await audio.read(note.audioKey),
        fileName,
        language,
      );
      if (!transcript) {
        await fail('no_speech');
        return;
      }
      // Kept at once, so a later problem does not lose it or pay for it twice.
      await db.careNote.update({ where, data: { transcript, model: transcriber.name } });
    }
    const written = await writeNote(writer, transcript, language);
    await db.careNote.update({
      where,
      data: {
        progress: 'ready',
        fields: written.fields,
        englishNote: written.englishNote,
        localNote: written.localNote,
        changeInCondition: written.concerns.length > 0,
        suggestedConcerns: written.concerns,
        model: [note.model ?? transcriber.name, writer.name].join(' + '),
      },
    });
  } catch (error) {
    if (isLastTry || error instanceof BadNoteError) await fail('service');
    if (!(error instanceof BadNoteError)) throw error;
  }
}
