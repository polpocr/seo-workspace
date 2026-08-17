import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Repo-root .env, whether cwd is root or apps/api and whether we run from src or dist. */
export function rootEnvPaths(): string[] {
  return [
    join(process.cwd(), '.env'),
    resolve(process.cwd(), '../../.env'),
    resolve(__dirname, '../../../.env'),
  ];
}

export function loadRootEnv() {
  for (const path of rootEnvPaths()) {
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const i = t.indexOf('=');
      if (i < 0) continue;
      const key = t.slice(0, i).trim();
      let val = t.slice(i + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
    break;
  }
  if (!process.env.PRODUCT_URL && process.env.RENDER_EXTERNAL_URL) {
    process.env.PRODUCT_URL = process.env.RENDER_EXTERNAL_URL;
  }
}

loadRootEnv();
