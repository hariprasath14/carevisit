import {
  appLanguageSchema,
  spokenLanguageSchema,
  type CurrentUser,
  type Login,
  type UpdateMe,
} from '@carevisit/shared';
import type { Db } from '../db';
import { demoAgencyName, demoOfficeEmail } from '../demo/people';
import type { Prisma } from '../generated/prisma/client';
import { hashPassword, verifyPassword } from './password';

/** The signed-in person as the API sees them. Every query must use this agencyId. */
export interface SignedInUser extends CurrentUser {
  agencyId: string;
}

const withDetails = { agency: true, caregiver: true } satisfies Prisma.UserInclude;
type UserRow = Prisma.UserGetPayload<{ include: typeof withDetails }>;

function toSignedInUser(row: UserRow): SignedInUser {
  return {
    id: row.id,
    agencyId: row.agencyId,
    name: row.name,
    email: row.email,
    role: row.role,
    appLanguage: appLanguageSchema.parse(row.appLanguage),
    agency: { name: row.agency.name, timeZone: row.agency.timeZone },
    caregiver: row.caregiver && {
      id: row.caregiver.id,
      spokenLanguage: spokenLanguageSchema.parse(row.caregiver.preferredLanguage),
    },
  };
}

let unusedHash: Promise<string> | undefined;

/** Returns the person when the email and password match, otherwise null. */
export async function checkLogin(db: Db, { email, password }: Login): Promise<SignedInUser | null> {
  const row = await db.user.findUnique({ where: { email }, include: withDetails });
  // Do the same work for an unknown email, so the answer time does not show which emails exist.
  unusedHash ??= hashPassword('no account uses this');
  const matches = await verifyPassword(password, row?.passwordHash ?? (await unusedHash));
  return row && matches ? toSignedInUser(row) : null;
}

/** Finds the made-up office account. Returns null when this database has no demo data. */
export async function findDemoUser(db: Db): Promise<SignedInUser | null> {
  const row = await db.user.findFirst({
    where: { email: demoOfficeEmail, role: 'coordinator', agency: { name: demoAgencyName } },
    include: withDetails,
  });
  return row && toSignedInUser(row);
}

export async function findUser(db: Db, id: string): Promise<SignedInUser | null> {
  const row = await db.user.findUnique({ where: { id }, include: withDetails });
  return row && toSignedInUser(row);
}

export async function updateUser(
  db: Db,
  user: SignedInUser,
  changes: UpdateMe,
): Promise<SignedInUser> {
  const row = await db.user.update({
    where: { agencyId_id: { agencyId: user.agencyId, id: user.id } },
    data: { appLanguage: changes.appLanguage },
    include: withDetails,
  });
  return toSignedInUser(row);
}
