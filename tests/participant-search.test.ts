import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDb } from '../server/db';

describe('searchParticipants name', () => {
  it('matches a full name split across first and last name', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'research-search-'));
    const db = createDb(path.join(dir, 'research.db'));
    db.createParticipant({
      firstName: 'aaa bb',
      lastName: 'ccc dd',
      dateOfBirth: '1990-01-01',
      email: 'aaa.bb.ccc.dd@example.com',
      city: 'Bristol',
      consentStatus: 'Consented',
      status: 'Active',
    });

    const found = db.searchParticipants({ surname: 'aaa bb ccc dd' });
    expect(found.map((person) => person.fullName)).toContain('aaa bb ccc dd');
    expect(db.searchParticipants({ surname: 'aaa bb' }).some((person) => person.fullName === 'aaa bb ccc dd')).toBe(true);
    expect(db.searchParticipants({ surname: 'ccc dd' }).some((person) => person.fullName === 'aaa bb ccc dd')).toBe(true);
  });
});
