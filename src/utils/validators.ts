export function nonEmpty(s?: string) { return !!s && s.trim().length > 0; }

/**
 * Проверяет, можно ли объект безопасно сериализовать в JSON
 * @param x - объект для проверки
 * @returns true если объект можно сериализовать в JSON, false в противном случае
 */
export function isJSONSafe(x: any): boolean {
  try {
    JSON.stringify(x);
    return true;
  } catch (e) {
    console.error('Not JSON-safe:', e);
    return false;
  }
}
