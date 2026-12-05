import { DEFAULT_LADDER, stepFor } from './punishment';

describe('punishment ladder', () => {
  it('follows the recovered default progression', () => {
    expect(stepFor(1)).toEqual({ punishment: 'suspension', hours: 24 });
    expect(stepFor(2)).toEqual({ punishment: 'suspension', hours: 48 });
    expect(stepFor(3)).toEqual({ punishment: 'suspension', hours: 720 });
    expect(stepFor(4)).toEqual({ punishment: 'ban' });
  });

  it('repeats the final step beyond the ladder', () => {
    expect(stepFor(9)).toEqual({ punishment: 'ban' });
  });

  it('honours an admin-configured ladder', () => {
    const custom = [{ punishment: 'suspension' as const, hours: 12 }, { punishment: 'ban' as const }];
    expect(stepFor(1, custom)).toEqual({ punishment: 'suspension', hours: 12 });
    expect(stepFor(5, custom)).toEqual({ punishment: 'ban' });
  });

  it('rejects an invalid sequence number', () => {
    expect(() => stepFor(0)).toThrow();
    expect(DEFAULT_LADDER).toHaveLength(4);
  });
});
