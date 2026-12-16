import * as path from 'path';

/**
 * Where the API keeps files people upload: uploads/ (public pictures and avatars),
 * private-uploads/ (receipts) and storage/ (the document store). One folder, so a host
 * that keeps a single directory across deploys keeps all of them. Defaults to the
 * working directory, which is where they have always been.
 */
export const DATA_DIR = path.resolve(process.env.DATA_DIR || process.cwd());

export const dataPath = (...parts: string[]) => path.join(DATA_DIR, ...parts);
