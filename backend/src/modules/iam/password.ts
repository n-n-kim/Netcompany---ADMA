import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP scrypt profile: N=2^17, r=8, p=1, off the event loop.
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error); else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${(await derive(password, salt)).toString('hex')}`;
}

export async function verifyPassword(password: string, encoded: string | null): Promise<boolean> {
  const parts = encoded?.split('$');
  const valid = parts?.length === 3 && parts[0] === 'scrypt'
    && /^[a-f0-9]{32}$/.test(parts[1]) && /^[a-f0-9]{128}$/.test(parts[2]);
  // Do the same expensive work for unknown users / Google-only accounts.
  const actual = await derive(password, valid ? parts![1] : '0'.repeat(32));
  const expected = Buffer.from(valid ? parts![2] : '0'.repeat(128), 'hex');
  return timingSafeEqual(actual, expected) && Boolean(valid);
}
