import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

const blocked = new BlockList();
blocked.addSubnet('0.0.0.0', 8, 'ipv4');
blocked.addSubnet('10.0.0.0', 8, 'ipv4');
blocked.addSubnet('127.0.0.0', 8, 'ipv4');
blocked.addSubnet('169.254.0.0', 16, 'ipv4');
blocked.addSubnet('172.16.0.0', 12, 'ipv4');
blocked.addSubnet('192.168.0.0', 16, 'ipv4');
blocked.addAddress('::1', 'ipv6');
blocked.addSubnet('fc00::', 7, 'ipv6');
blocked.addSubnet('fe80::', 10, 'ipv6');
blocked.addSubnet('::ffff:0.0.0.0', 104, 'ipv6');
blocked.addSubnet('::ffff:10.0.0.0', 104, 'ipv6');
blocked.addSubnet('::ffff:127.0.0.0', 104, 'ipv6');
blocked.addSubnet('::ffff:169.254.0.0', 112, 'ipv6');
blocked.addSubnet('::ffff:172.16.0.0', 108, 'ipv6');
blocked.addSubnet('::ffff:192.168.0.0', 112, 'ipv6');
blocked.addAddress('fd00:ec2::254', 'ipv6');

const BLOCKED_HOSTS = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.goog',
]);

export class SsrfError extends Error {
  constructor(message = 'URL no pública o no permitida') {
    super(message);
    this.name = 'SsrfError';
  }
}

export type SsrfOptions = { allowPrivate?: boolean };

export function parseHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SsrfError('URL inválida');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SsrfError('Solo se permiten URLs HTTP o HTTPS');
  }
  if (url.username || url.password) {
    throw new SsrfError('URL no pública o no permitida');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith('.localhost')) {
    throw new SsrfError('URL no pública o no permitida');
  }
  return url;
}

export function isBlockedIp(ip: string): boolean {
  const version = isIP(ip);
  if (!version) return true;
  return blocked.check(ip, version === 6 ? 'ipv6' : 'ipv4');
}

export async function assertPublicUrl(raw: string, opts: SsrfOptions = {}): Promise<URL> {
  const url = parseHttpUrl(raw);
  if (opts.allowPrivate) return url;

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host)) {
    if (isBlockedIp(host)) throw new SsrfError('URL no pública o no permitida');
    return url;
  }

  let records: { address: string }[];
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new SsrfError('No se pudo resolver el host');
  }
  if (!records.length) throw new SsrfError('No se pudo resolver el host');
  for (const rec of records) {
    if (isBlockedIp(rec.address)) throw new SsrfError('URL no pública o no permitida');
  }
  return url;
}
