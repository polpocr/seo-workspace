import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

export function mysqlAdapter() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL missing');
  const u = new URL(raw);
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  const sslMode = u.searchParams.get('sslaccept');
  const certParam = u.searchParams.get('sslcert');
  const caPath = certParam
    ? resolve(process.cwd(), certParam)
    : resolve(process.cwd(), 'certs/rds-global-bundle.pem');

  let ssl: { rejectUnauthorized: boolean; ca?: Buffer } | undefined;
  if (!local && sslMode !== 'none') {
    ssl = {
      rejectUnauthorized: sslMode !== 'accept_invalid_certs',
      ...(existsSync(caPath) ? { ca: readFileSync(caPath) } : {}),
    };
  }
  return new PrismaMariaDb({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, '').split('?')[0]),
    connectionLimit: 5,
    ssl,
    connectTimeout: 15_000,
  });
}
