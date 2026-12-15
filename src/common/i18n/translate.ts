import { Lang, Tri } from './lang';
import { MESSAGES, Msg, VALIDATION } from './messages';
import { FIELDS } from './fields';
import { VALUES } from './glossary';

interface Compiled {
  re: RegExp;
  names: string[];
  text: Msg;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(list: Msg[]): Compiled[] {
  return list.map((text) => {
    const names: string[] = [];
    const pattern = text.en
      .split(/(\{[a-zA-Z]+\})/)
      .map((part) => {
        const m = /^\{([a-zA-Z]+)\}$/.exec(part);
        if (!m) return escape(part);
        names.push(m[1]);
        return '(.+?)';
      })
      .join('');
    return { re: new RegExp(`^${pattern}\\.?$`), names, text };
  });
}

const COMPILED_MESSAGES = compile(MESSAGES);
const COMPILED_VALIDATION = compile(VALIDATION);

/** Turns a property path such as "previousAssignments.0.startDate" into a readable name. */
function fieldName(path: string, lang: Lang): string {
  const last = path.split('.').filter((p) => !/^\d+$/.test(p)).pop() ?? path;
  return FIELDS[last]?.[lang] ?? last;
}

function fill(template: string, names: string[], values: string[], lang: Lang, isValidation: boolean): string {
  return names.reduce((out, name, i) => {
    let v = values[i];
    if (isValidation && name === 'field') v = fieldName(v, lang);
    else if (VALUES[v]) v = VALUES[v][lang];
    return out.split(`{${name}}`).join(v);
  }, template);
}

/** Translates one message; returns null if it is not in the catalog. */
export function translateKnown(message: string, lang: Lang): string | null {
  for (const [list, isValidation] of [
    [COMPILED_VALIDATION, true],
    [COMPILED_MESSAGES, false],
  ] as const) {
    for (const c of list) {
      const m = c.re.exec(message);
      if (m) return fill(lang === 'en' ? (c.text.say ?? c.text.en) : c.text[lang], c.names, m.slice(1), lang, isValidation);
    }
  }
  return null;
}

export function translate(message: string, lang: Lang): string {
  // English too goes through the catalog, so codes inside messages (ASSIGN, EXPENSES, field names) read naturally.
  return translateKnown(message, lang) ?? message;
}

/** A text kept in all three languages, picked for the reader. */
export const tri = (t: Tri, lang: Lang) => t[lang] ?? t.en;
