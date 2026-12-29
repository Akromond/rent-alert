import type { en } from './en';

export type Dictionary = typeof en;
export type Plural = { one: string; other: string };

/** Translations may be incomplete while they are being drafted. */
export type PartialDictionary<T = Dictionary> = {
  [K in keyof T]?: T[K] extends string ? string : T[K] extends Plural ? Partial<Plural> : PartialDictionary<T[K]>;
};
