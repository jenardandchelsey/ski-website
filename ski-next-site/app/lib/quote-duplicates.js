import { createHash, randomUUID } from 'node:crypto';

const RETENTION_SECONDS = 24 * 60 * 60;
const LEASE_SECONDS = 300;
const normalize = (value) => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');

export function quoteFingerprint(submission, files) {
  // Include every field and attachment content: changed plans or project details
  // are new inquiries. Store only the digest, never contact details or uploads.
  const fields = Object.keys(submission).sort().map((key) => [key,
    key === 'phone' ? String(submission[key]).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '') : normalize(submission[key]),
  ]);
  const attachments = files.map((file) => [file.contentType, createHash('sha256').update(file.content).digest('hex')]).sort();
  return createHash('sha256').update(JSON.stringify([fields, attachments])).digest('hex');
}

async function command(args) {
  const endpoint = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!endpoint || !token) throw new Error('Duplicate store not configured');
  if (new URL(endpoint).protocol !== 'https:') throw new Error('Duplicate store requires HTTPS');
  const response = await fetch(endpoint, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), cache: 'no-store', signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error('Duplicate store unavailable');
  const data = await response.json();
  if (data.error || !Object.hasOwn(data, 'result')) throw new Error('Invalid duplicate store response');
  return data.result;
}

export async function reserveQuote(submission, files) {
  const key = `ski:quote:v1:${quoteFingerprint(submission, files)}`;
  const owner = randomUUID();
  try {
    const result = await command(['SET', key, owner, 'NX', 'EX', LEASE_SECONDS]);
    if (result !== 'OK' && result !== null) throw new Error('Invalid reservation response');
    return { key, owner, duplicate: result === null };
  } catch {
    // A storage outage must not lose a real customer's request.
    console.warn('Quote duplicate protection unavailable; allowing submission.');
    return { duplicate: false };
  }
}

export async function finishQuote(reservation, delivered) {
  if (!reservation?.key || reservation.duplicate) return;
  const script = delivered
    ? "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('SET', KEYS[1], 'delivered', 'EX', ARGV[2]) end return nil"
    : "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return nil";
  try {
    await command(['EVAL', script, 1, reservation.key, reservation.owner, RETENTION_SECONDS]);
  } catch {
    console.warn('Could not update quote duplicate reservation.');
  }
}
