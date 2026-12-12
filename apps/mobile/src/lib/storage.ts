import * as SecureStore from 'expo-secure-store';

/** Saves small values in the phone's protected storage (Keychain or Keystore). */
export const readItem = (key: string): Promise<string | null> => SecureStore.getItemAsync(key);
export const writeItem = (key: string, value: string): Promise<void> =>
  SecureStore.setItemAsync(key, value);
export const removeItem = (key: string): Promise<void> => SecureStore.deleteItemAsync(key);
