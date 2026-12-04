import { newerSnapshot, parsePhaseRow } from './phase';

describe('parsePhaseRow', () => {
  it('accepts a row with a known phase and a revision', () => {
    expect(parsePhaseRow({ phase: 'survey', revision: 3, updated_at: 'x' })).toEqual({
      phase: 'survey',
      revision: 3,
    });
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
    expect(newerSnapshot(null, { phase: 'waiting', revision: 0 })).toEqual({
      phase: 'waiting',
      revision: 0,
    });
  });

  it('follows the presenter to a newer phase', () => {
    expect(
      newerSnapshot({ phase: 'waiting', revision: 0 }, { phase: 'survey', revision: 1 }),
    ).toEqual({ phase: 'survey', revision: 1 });
  });

  it('follows a reset back to waiting, because it is a newer revision', () => {
    expect(
      newerSnapshot({ phase: 'reveal', revision: 3 }, { phase: 'waiting', revision: 4 }),
    ).toEqual({ phase: 'waiting', revision: 4 });
  });

  it('ignores a stale read that arrives after a newer realtime event', () => {
    const current = { phase: 'candidates', revision: 5 } as const;

    expect(newerSnapshot(current, { phase: 'survey', revision: 4 })).toBe(current);
  });

  it('keeps the current snapshot when the same revision arrives twice', () => {
    const current = { phase: 'survey', revision: 1 } as const;

    expect(newerSnapshot(current, { phase: 'survey', revision: 1 })).toBe(current);
  });
});
