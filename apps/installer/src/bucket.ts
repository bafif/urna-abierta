import { randomBytes } from 'node:crypto';
import { S3Error, s3Client, type S3ClientOptions } from '../../server/src/s3.ts';

/** An S3 storage of the party's, where the server sends every backup and the photos of the tally sheets, encrypted. */
export interface Bucket {
  /** Only the address, without the bucket. */
  endpoint: string;
  name: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** The folder of this installation: two that shared one would delete each other's backups. */
  prefix: string;
}

/** What a provider may write in a name or a key, and nothing that a shell would read as something else. */
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{1,254}$/;
const REGION = /^[A-Za-z0-9-]{1,64}$/;
const KEY = /^[\w+/=.-]{8,512}$/;

export const newPrefix = () => `urna-${randomBytes(4).toString('hex')}/`;

/** What a person pasted, into what the server needs. It throws when it cannot be right. */
export function bucketFor(typed: Record<string, unknown>, prefix = newPrefix()): Bucket {
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  let address: URL;
  try {
    address = new URL(/^https?:\/\//.test(text(typed.endpoint)) ? text(typed.endpoint) : `https://${text(typed.endpoint)}`);
  } catch {
    throw new Error('bucket_bad_address');
  }
  // Without https, whoever is in the middle sees the signed requests. In this same computer there is no middle.
  if (address.protocol !== 'https:' && address.hostname !== '127.0.0.1') throw new Error('bucket_bad_address');
  const name = text(typed.name);
  const region = text(typed.region) || 'us-east-1';
  const accessKeyId = text(typed.accessKeyId);
  const secretAccessKey = text(typed.secretAccessKey);
  if (!NAME.test(name) || !REGION.test(region) || !KEY.test(accessKeyId) || !KEY.test(secretAccessKey)) throw new Error('bucket_bad_data');
  return { endpoint: address.origin, name, region, accessKeyId, secretAccessKey, prefix };
}

export type BucketCheck = 'ok' | 'no_connection' | 'no_bucket' | 'refused' | 'no_list' | 'no_delete' | 'failed';

/**
 * Does with a small object what the server is going to do with every backup: save it, read it, list it and delete it.
 * Better to find out here that a key falls short than on the day the server is lost.
 */
export async function checkBucket(bucket: Bucket, options: S3ClientOptions = {}): Promise<{ result: BucketCheck; detail?: string }> {
  const client = s3Client({ ...bucket, bucket: bucket.name }, { attempts: 2, timeoutMs: 15_000, ...options });
  const key = `${bucket.prefix}prueba-del-instalador`;
  const content = randomBytes(16);
  const failed = (error: unknown, denied: BucketCheck): { result: BucketCheck; detail?: string } => {
    const { status, code, message } = error as S3Error;
    if (status === undefined) return { result: 'no_connection', detail: message };
    if (code === 'NoSuchBucket') return { result: 'no_bucket', detail: message };
    return { result: status === 401 || status === 403 ? denied : 'failed', detail: message };
  };
  try {
    await client.put(key, content);
    if (!(await client.get(key))?.equals(content)) return { result: 'failed' };
  } catch (error) {
    return failed(error, 'refused');
  }
  let listed: { result: BucketCheck; detail?: string } | null = null;
  try {
    if (!(await client.list(bucket.prefix)).includes(key)) listed = { result: 'no_list' };
  } catch (error) {
    listed = failed(error, 'no_list');
  }
  try {
    await client.delete(key);
  } catch (error) {
    return failed(error, 'no_delete');
  }
  return listed ?? { result: 'ok' };
}

/** The lines the server reads. */
export const bucketSettings = (bucket: Bucket): [string, string][] => [
  ['URNA_S3_ENDPOINT', bucket.endpoint],
  ['URNA_S3_BUCKET', bucket.name],
  ['URNA_S3_REGION', bucket.region],
  ['URNA_S3_PREFIX', bucket.prefix],
  ['URNA_S3_ACCESS_KEY_ID', bucket.accessKeyId],
  ['URNA_S3_SECRET_ACCESS_KEY', bucket.secretAccessKey],
];
