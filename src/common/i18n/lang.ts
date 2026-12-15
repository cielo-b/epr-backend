export type Lang = 'en' | 'fr' | 'rw';
export const LANGS: Lang[] = ['en', 'fr', 'rw'];

/** A text in the three languages of the system. */
export type Tri = Record<Lang, string>;

/**
 * Language for a request: ?lang=, then Accept-Language, then the user's saved choice, then English.
 * "rw" and "kin" both mean Kinyarwanda.
 */
export function pickLang(...candidates: (string | string[] | undefined | null)[]): Lang {
  for (const c of candidates) {
    if (!c) continue;
    const raw = Array.isArray(c) ? c[0] : c;
    for (const part of raw.toLowerCase().split(',')) {
      const code = part.trim().split(';')[0].split('-')[0];
      if (code === 'rw' || code === 'kin') return 'rw';
      if (code === 'fr') return 'fr';
      if (code === 'en') return 'en';
    }
  }
  return defaultLang();
}

/** Language used when nothing else says which one: DEFAULT_LANGUAGE (en, fr or rw), else English. */
export function defaultLang(): Lang {
  const d = (process.env.DEFAULT_LANGUAGE || '').toLowerCase();
  return d === 'fr' || d === 'rw' ? d : 'en';
}

export function langOfRequest(req: any): Lang {
  return pickLang(req?.query?.lang, req?.headers?.['accept-language'], req?.user?.preferredLanguage);
}
