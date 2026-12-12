import type { SeeConcerns, VisitDetail } from '@carevisit/shared';
import type { SignedInUser } from '../auth/users';
import type { Db } from '../db';
import { HttpError } from '../http-error';
import { getVisit } from '../visits/detail';
import { visitsFor } from '../visits/list';
import { lockVisit } from '../visits/lock';

/** The name of this change in the audit log. */
export const CONCERNS_SEEN = 'concerns_seen';

/**
 * Somebody in the office has read a note's concerns, and may say what happens next.
 * It settles all of them at once and cannot be changed later.
 */
export async function seeConcerns(
  db: Db,
  user: SignedInUser,
  noteId: string,
  { nextStep }: SeeConcerns,
): Promise<VisitDetail> {
  const { agencyId } = user;
  const note = await db.careNote.findFirst({
    // The office does not know that a draft exists.
    where: { agencyId, id: noteId, status: 'confirmed', visit: visitsFor(user) },
    select: { visitId: true },
  });
  if (!note) throw new HttpError(404, 'This note was not found');
  const { visitId } = note;

  await db.$transaction(async (tx) => {
    await lockVisit(tx, user, visitId);
    const open = { agencyId, noteId, status: 'open' as const };
    const concerns = await tx.concern.findMany({ where: open, orderBy: { id: 'asc' } });
    if (concerns.length === 0) throw new HttpError(409, 'Somebody has already seen this');

    const now = new Date();
    await tx.concern.updateMany({
      where: open,
      data: {
        status: 'acknowledged',
        acknowledgedById: user.id,
        acknowledgedAt: now,
        followUp: nextStep,
      },
    });
    const summaries = concerns.map(({ summary }) => summary);
    await tx.auditLog.create({
      data: {
        agencyId,
        entity: 'visit',
        entityId: visitId,
        action: CONCERNS_SEEN,
        before: { noteId, concerns: summaries, status: 'open' },
        after: { noteId, concerns: summaries, status: 'acknowledged', nextStep },
        actorId: user.id,
        createdAt: now,
      },
    });
  });
  return getVisit(db, user, visitId);
}
