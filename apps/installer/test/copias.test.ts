import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fakeS3, type FakeS3 } from '../../server/test/fake-s3.ts';
import { readme } from '../src/access.ts';
import { bucketFor, checkBucket } from '../src/bucket.ts';
import { newSecrets, renderScript } from '../src/settings.ts';

const credentials = { region: 'sa-east-1', accessKeyId: 'CLAVEDEPRUEBA', secretAccessKey: 'secreto/de+prueba=' };

describe('a storage for the backups', () => {
  let server: FakeS3;
  const typed = (changes: object = {}) => ({ endpoint: server.endpoint, name: 'fotos-prueba', ...credentials, ...changes });
  const check = async (changes: object = {}) => (await checkBucket(bucketFor(typed(changes)), { attempts: 1 })).result;

  beforeEach(async () => {
    server = await fakeS3(credentials);
  });
  afterEach(() => server.close());

  it('does with a small object what the server will do with each backup, and leaves nothing behind', async () => {
    expect(await check()).toBe('ok');
    expect(server.requests.map((request) => request.method)).toEqual(['PUT', 'GET', 'GET', 'DELETE']);
    expect(server.objects.size).toBe(0);
  });

  it('says what is wrong while it can still be fixed', async () => {
    expect(await check({ name: 'otro-bucket' })).toBe('no_bucket');
    expect(await check({ secretAccessKey: 'equivocada' })).toBe('refused');
    server.denyListing(true);
    expect(await check()).toBe('no_list');
    expect(server.objects.size).toBe(0);
    const { endpoint } = server;
    await server.close();
    expect(await check({ endpoint })).toBe('no_connection');
    server = await fakeS3(credentials);
  });

  it('takes the address as people paste it, and nothing a shell could read as an order', () => {
    expect(bucketFor(typed({ endpoint: ' s3.sa-east-1.amazonaws.com/ ' })).endpoint).toBe('https://s3.sa-east-1.amazonaws.com');
    expect(bucketFor(typed({ region: '' })).region).toBe('us-east-1');
    expect(() => bucketFor(typed({ endpoint: 'http://s3.ejemplo.test' }))).toThrow('bucket_bad_address');
    expect(() => bucketFor(typed({ endpoint: '' }))).toThrow('bucket_bad_address');
    for (const wrong of [{ name: 'a; reboot' }, { secretAccessKey: '$(reboot)secreto' }, { accessKeyId: '' }, { region: 'a b' }]) expect(() => bucketFor(typed(wrong))).toThrow('bucket_bad_data');
  });

  it('gives each installation a folder of its own, so that two on one bucket never delete each other’s backups', () => {
    const [one, other] = [bucketFor(typed()), bucketFor(typed())];
    expect(one.prefix).toMatch(/^urna-[0-9a-f]{8}\/$/);
    expect(one.prefix).not.toBe(other.prefix);
  });

  it('reaches the server in the block, which still fits in what clouds accept', () => {
    const settings = { secrets: newSecrets(), site: 'https://203.0.113.24', cert: 'ip' as const, theme: 'aula' };
    const bucket = bucketFor(typed({ endpoint: 'https://s3.sa-east-1.amazonaws.com' }));
    const lines = renderScript({ ...settings, bucket }).split('\n');
    expect(lines).toEqual(expect.arrayContaining(['URNA_S3_ENDPOINT=https://s3.sa-east-1.amazonaws.com', 'URNA_S3_BUCKET=fotos-prueba', 'URNA_S3_REGION=sa-east-1', `URNA_S3_PREFIX=${bucket.prefix}`, 'URNA_S3_ACCESS_KEY_ID=CLAVEDEPRUEBA', 'URNA_S3_SECRET_ACCESS_KEY=secreto/de+prueba=']));
    expect(Buffer.byteLength(lines.join('\n'))).toBeLessThan(16 * 1024);
    expect(renderScript(settings).split('\n').filter((line) => /^URNA_S3_\w+=[^$]/.test(line))).toEqual([]);
  });

  it('the access file says where they are, without the key that gets in', () => {
    const access = { address: '', setupLink: '', recoveryKey: 'X', user: 'urna-admin', key: 'k', bucket: { endpoint: 'https://s3.ejemplo.test', name: 'copias', folder: 'urna-12345678/' } };
    expect(readme(access, 'es')).toContain('Las copias también están en: https://s3.ejemplo.test, bucket copias, carpeta urna-12345678/backups/');
    expect(readme(access, 'en')).toContain('folder urna-12345678/backups/');
  });
});
