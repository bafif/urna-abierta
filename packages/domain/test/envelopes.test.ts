import { expect, it } from 'vitest';
import { lastEnvelopeCount } from '../src/index.ts';

it('correcting an earlier day does not change what the ballot box holds now', () => {
  const count = (day: string, envelopes: number) => ({ day, envelopes, marked: envelopes });
  expect(lastEnvelopeCount([])).toBeNull();
  expect(lastEnvelopeCount([count('2027-04-06', 100), count('2027-04-08', 300), count('2027-04-06', 101)])?.envelopes).toBe(300);
  expect(lastEnvelopeCount([count('2027-04-08', 300), count('2027-04-08', 301)])?.envelopes).toBe(301);
});
