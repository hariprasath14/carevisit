import { Router, type Response } from 'express';
import { ipKeyGenerator, rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import {
  currentUserSchema,
  loginSchema,
  updateMeSchema,
  type CurrentUser,
  type Session,
  type SignInOptions,
} from '@carevisit/shared';
import type { Db } from '../db';
import { HttpError, parseInput } from '../http-error';
import { requireUser, signedInUser } from './middleware';
import type { Tokens } from './token';
import { checkLogin, findDemoUser, updateUser, type SignedInUser } from './users';

/** Drops anything the apps do not need, such as the agency ID. */
const toResponse = (user: SignedInUser): CurrentUser => currentUserSchema.parse(user);

const FIFTEEN_MINUTES = 15 * 60_000;

const limits = {
  windowMs: FIFTEEN_MINUTES,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: () => {
    throw new HttpError(429, 'Too many tries. Wait 15 minutes and try again.');
  },
} as const;

/** Counts only failed sign-ins. */
function limitFailures(limit: number, perEmail: boolean): RateLimitRequestHandler {
  return rateLimit({
    ...limits,
    limit,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const ip = ipKeyGenerator(req.ip ?? 'unknown');
      if (!perEmail) return ip;
      const login = loginSchema.safeParse(req.body);
      return `${ip} ${login.success ? login.data.email : ''}`;
    },
  });
}

interface AuthOptions {
  /** Lets visitors open the made-up agency without a password. */
  demoSignIn: boolean;
}

export function authRoutes(db: Db, tokens: Tokens, { demoSignIn }: AuthOptions): Router {
  const router = Router();

  async function sendSession(res: Response, user: SignedInUser, keepSignedIn = false) {
    const token = await tokens.create(user.id, keepSignedIn);
    const session: Session = { token, user: toResponse(user) };
    res.set('Cache-Control', 'no-store').json(session);
  }

  router.get('/auth/options', async (_req, res) => {
    const options: SignInOptions = { demo: demoSignIn && (await findDemoUser(db)) !== null };
    res.json(options);
  });

  router.post('/auth/demo', rateLimit({ ...limits, limit: 60 }), async (_req, res) => {
    const user = demoSignIn ? await findDemoUser(db) : null;
    if (!user) throw new HttpError(404, 'Not found');
    await sendSession(res, user);
  });

  router.post(
    '/auth/login',
    limitFailures(50, false),
    limitFailures(10, true),
    async (req, res) => {
      const login = parseInput(loginSchema, req.body);
      const user = await checkLogin(db, login);
      if (!user) throw new HttpError(401, 'The email or password is wrong');
      await sendSession(res, user, login.keepSignedIn);
    },
  );

  router.get('/me', requireUser(db, tokens), (_req, res) => {
    res.json(toResponse(signedInUser(res)));
  });

  router.patch('/me', requireUser(db, tokens), async (req, res) => {
    const changes = parseInput(updateMeSchema, req.body);
    res.json(toResponse(await updateUser(db, signedInUser(res), changes)));
  });

  return router;
}
