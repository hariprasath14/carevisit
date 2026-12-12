import type { RequestHandler, Response } from 'express';
import type { Role } from '@carevisit/shared';
import type { Db } from '../db';
import { HttpError } from '../http-error';
import type { Tokens } from './token';
import { findUser, type SignedInUser } from './users';

/** Lets only signed-in people through. Reads the account each time, so changes apply at once. */
export function requireUser(db: Db, tokens: Tokens): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const userId = token ? await tokens.read(token) : null;
    const user = userId ? await findUser(db, userId) : null;
    if (!user) throw new HttpError(401, 'Please sign in');
    res.locals.user = user;
    next();
  };
}

/** Use after requireUser. */
export function requireRole(role: Role): RequestHandler {
  return (_req, res, next) => {
    if (signedInUser(res).role !== role) throw new HttpError(403, 'Your account cannot open this');
    next();
  };
}

export function signedInUser(res: Response): SignedInUser {
  const user = res.locals.user as SignedInUser | undefined;
  if (!user) throw new Error('This route is missing requireUser');
  return user;
}
