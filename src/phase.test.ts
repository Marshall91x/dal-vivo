import { newerSnapshot, parsePhaseRow } from './phase';

describe('parsePhaseRow', () => {
  it('accepts a row with a known phase, a revision and the closed flag', () => {
    expect(parsePhaseRow({ phase: 'survey', revision: 3, closed: true, updated_at: 'x' })).toEqual({
      phase: 'survey',
      revision: 3,
      closed: true,
    });
  });

  it.each([
    ['missing', { phase: 'survey', revision: 3 }],
    ['not a boolean', { phase: 'survey', revision: 3, closed: 'true' }],
  ])('treats a closed flag that is %s as an open phase', (_, row) => {
    expect(parsePhaseRow(row)).toEqual({ phase: 'survey', revision: 3, closed: false });
  });

  it.each([
    ['an unknown phase', { phase: 'sondaggio', revision: 1 }],
    ['a missing revision', { phase: 'survey' }],
    ['a non-integer revision', { phase: 'survey', revision: '1' }],
    ['null', null],
    ['a string', 'survey'],
  ])('rejects %s', (_, row) => {
    expect(parsePhaseRow(row)).toBeNull();
  });
});

describe('newerSnapshot', () => {
  it('takes the first snapshot', () => {
    expect(newerSnapshot(null, { phase: 'waiting', revision: 0, closed: false })).toEqual({
      phase: 'waiting',
      revision: 0,
      closed: false,
    });
  });

  it('follows the presenter to a newer phase', () => {
    expect(
      newerSnapshot(
        { phase: 'waiting', revision: 0, closed: false },
        { phase: 'survey', revision: 1, closed: false },
      ),
    ).toEqual({ phase: 'survey', revision: 1, closed: false });
  });

  it('follows a reset back to waiting, because it is a newer revision', () => {
    expect(
      newerSnapshot(
        { phase: 'reveal', revision: 3, closed: false },
        { phase: 'waiting', revision: 4, closed: false },
      ),
    ).toEqual({ phase: 'waiting', revision: 4, closed: false });
  });

  it('ignores a stale read that arrives after a newer realtime event', () => {
    const current = { phase: 'candidates', revision: 5, closed: false } as const;

    expect(newerSnapshot(current, { phase: 'survey', revision: 4, closed: false })).toBe(current);
  });

  it('keeps the current snapshot when the same revision arrives twice', () => {
    const current = { phase: 'survey', revision: 1, closed: false } as const;

    expect(newerSnapshot(current, { phase: 'survey', revision: 1, closed: false })).toBe(current);
  });
});
