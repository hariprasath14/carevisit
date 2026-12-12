/** The browser preview has no protected storage. It is only for trying the app out. */
export const readItem = async (key: string): Promise<string | null> => localStorage.getItem(key);
export const writeItem = async (key: string, value: string): Promise<void> => {
  localStorage.setItem(key, value);
};
export const removeItem = async (key: string): Promise<void> => {
  localStorage.removeItem(key);
};
