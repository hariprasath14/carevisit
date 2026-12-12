import type { SignedInUser } from '../auth/users';
import type { Prisma } from '../generated/prisma/client';

/** Lets one change at a time through for each visit, until the transaction ends. */
export async function lockVisit(
  tx: Prisma.TransactionClient,
  user: SignedInUser,
  visitId: string,
): Promise<void> {
  await tx.$queryRaw`
    SELECT id FROM visits
    WHERE id = ${visitId}::uuid AND agency_id = ${user.agencyId}::uuid FOR UPDATE`;
}
