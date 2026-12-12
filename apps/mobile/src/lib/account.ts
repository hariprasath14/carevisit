import {
  signInProblem,
  type AppLanguage,
  type LoginInput,
  type SignInProblem,
} from '@carevisit/shared';
import { api } from './api';
import { chooseGuestLanguage, chosenGuestLanguage, getSession, saveSession } from './session';

export type PhoneSignInProblem = SignInProblem | 'office';

/**
 * Signs a caregiver in. Returns what went wrong, or null when it worked.
 * `beforeEntering` runs once the account is accepted and before the app opens.
 */
export async function signIn(
  login: LoginInput,
  beforeEntering: () => Promise<void>,
): Promise<PhoneSignInProblem | null> {
  try {
    const { token, user } = await api.login(login);
    if (user.role !== 'caregiver') return 'office';
    await beforeEntering();
    // A language picked on the sign-in page wins over the one on the account.
    const appLanguage = chosenGuestLanguage() ?? user.appLanguage;
    await saveSession({ token, user: { ...user, appLanguage } });
    if (appLanguage !== user.appLanguage) await saveToAccount(appLanguage);
    return null;
  } catch (error) {
    return signInProblem(error);
  }
}

/** Changes the app's words at once, then saves the choice on the account. */
export async function changeLanguage(appLanguage: AppLanguage): Promise<void> {
  const session = getSession();
  if (!session) {
    chooseGuestLanguage(appLanguage);
    return;
  }
  if (session.user.appLanguage === appLanguage) return;
  await saveSession({ ...session, user: { ...session.user, appLanguage } });
  await saveToAccount(appLanguage);
}

async function saveToAccount(appLanguage: AppLanguage): Promise<void> {
  try {
    await api.updateMe({ appLanguage });
  } catch {
    // Without a connection the choice still applies on this phone.
  }
}
