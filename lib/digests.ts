import { createHash, createHmac } from 'node:crypto';

export function readPepper() {
  const pepper = process.env.AWARDS_PEPPER?.trim();
  if (!pepper || !/^[a-f0-9]{64}$/i.test(pepper)) {
    throw new Error('Configure AWARDS_PEPPER com 32 bytes em hexadecimal.');
  }
  return Buffer.from(pepper, 'hex');
}

export function inviteDigest(code: string) {
  return createHmac('sha256', readPepper()).update('invite:').update(code).digest('hex');
}

export function ipDigest(ip: string) {
  return createHmac('sha256', readPepper()).update('ip:').update(ip).digest('hex');
}

export function sessionDigest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
