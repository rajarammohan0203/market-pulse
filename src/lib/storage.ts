/** Reads a saved list. Broken or strange data gives an empty list, never a white page. */
export function readList<T>(key: string, isValid: (item: T) => boolean): T[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item) => item !== null && isValid(item)) : [];
  } catch {
    return [];
  }
}

export function saveList(key: string, list: unknown[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Storage is full or blocked. The list still works until the page is closed.
  }
}
