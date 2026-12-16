import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { dataPath } from '../common/paths';

/**
 * Chat attachments are private. A message stores a reference, /uploads/chats/<uuid>.<ext>;
 * people who can read the message get a signed link to the file that stops working after a
 * few hours, so a forwarded link, or one kept by someone who left the conversation, expires.
 * (Images are shown with <img>, which cannot send the sign-in token, hence the signature.)
 */
export const CHAT_DIR = dataPath('private-uploads', 'chats');
/** Where attachments were kept before they became private; still read, never served directly. */
export const LEGACY_CHAT_DIR = dataPath('uploads', 'chats');
fs.mkdirSync(CHAT_DIR, { recursive: true });

export const CHAT_REF = /^\/uploads\/chats\/([0-9a-f-]{36}\.[a-z0-9]{2,5})$/i;
const FILE_NAME = /^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i;
const LIFETIME_S = 12 * 3600;

function key() {
  // Derived from the session signing key, so there is no second secret to manage.
  return crypto.createHash('sha256').update(`chat-files:${process.env.JWT_SECRET ?? ''}`).digest();
}

const sign = (name: string, exp: number) => crypto.createHmac('sha256', key()).update(`${name}.${exp}`).digest('base64url');

/** The signed API path for a stored reference, or null when it is not a chat attachment. */
export function signedChatLink(ref?: string | null): string | null {
  const name = ref ? CHAT_REF.exec(ref)?.[1] : undefined;
  if (!name) return null;
  // Rounded to the hour, so the same link is handed out for a while and browsers can cache it.
  const exp = (Math.floor(Date.now() / 3_600_000) + 1) * 3600 + LIFETIME_S;
  return `/api/chat/files/${name}?exp=${exp}&sig=${sign(name, exp)}`;
}

/** The file on disk for a valid, unexpired signature; null otherwise. */
export function verifiedChatFile(name: string, exp: string, sig: string): string | null {
  const expires = Number(exp);
  if (!FILE_NAME.test(name) || !Number.isInteger(expires) || expires * 1000 < Date.now() || !sig) return null;
  const expected = Buffer.from(sign(name, expires));
  const given = Buffer.from(String(sig));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  for (const dir of [CHAT_DIR, LEGACY_CHAT_DIR]) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return file;
  }
  return null;
}
