export type Language = 'en' | 'es';
/** Every text of the interface exists in both languages. */
export type Text = Readonly<Record<Language, string>>;

const KEY = 'sketch-arcade:language';

export function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private windows may refuse storage; the games work without it
  }
}
export function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // see read()
  }
}

const saved = read(KEY);
let language: Language =
  saved === 'en' || saved === 'es' ? saved : globalThis.navigator?.language.startsWith('es') ? 'es' : 'en';

export const currentLanguage = () => language;
export function setLanguage(next: Language) {
  language = next;
  write(KEY, next);
}
export const t = (text: Text) => text[language];
export const seconds = (value: number) =>
  `${new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)} s`;
export const integer = (value: number) => new Intl.NumberFormat(language).format(Math.round(value));
