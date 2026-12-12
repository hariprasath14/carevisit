import { errors, jwtVerify, SignJWT } from 'jose';

const ALGORITHM = 'HS256';
const ISSUER = 'carevisit';
/** One working day, or 30 days when the person asks to stay signed in. */
const ONE_DAY = '12h';
const LONG = '30d';

export interface Tokens {
  create: (userId: string, keepSignedIn?: boolean) => Promise<string>;
  /** Returns the user ID, or null when the token is wrong or too old. */
  read: (token: string) => Promise<string | null>;
}

/** The token only says who the person is. Their role and agency are always read from the database. */
export function createTokens(secret: string): Tokens {
  const key = new TextEncoder().encode(secret);
  return {
    create: (userId, keepSignedIn = false) =>
      new SignJWT()
        .setProtectedHeader({ alg: ALGORITHM })
        .setSubject(userId)
        .setIssuer(ISSUER)
        .setIssuedAt()
        .setExpirationTime(keepSignedIn ? LONG : ONE_DAY)
        .sign(key),
    read: async (token) => {
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: [ALGORITHM],
          issuer: ISSUER,
          requiredClaims: ['sub', 'exp'],
        });
        return payload.sub ?? null;
      } catch (error) {
        if (error instanceof errors.JOSEError) return null;
        throw error;
      }
    },
  };
}
