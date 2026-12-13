export type ClassValue = string | false | null | undefined;

/** Joins truthy class names into one string. */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
