import type { AppLanguage } from '@carevisit/shared';
import { languageOf, useSessionState } from '../lib/session';
import { strings, type Strings } from './strings';

export const useLanguage = (): AppLanguage => languageOf(useSessionState());

/** The app's words in the language the person is using. */
export const useStrings = (): Strings => strings[useLanguage()];
