import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Progress, type SaveData } from '../src/game/Progress';
import { SaveStore } from '../src/game/SaveStore';

/** Written by the first release. Changing it would mean losing players' saves. */
const FIRST_RELEASE_SAVE =
  '{"v":1,"flags":{"hook":1,"camp0":1,"bell":1,"mir0":0,"lamp_cinder":1},"shells":33,' +
  '"maxHp":8,"at":"cinder","p":[420,4.7,-146],"hints":["sail"]}';

describe('SaveStore', () => {
  const stored = new Map<string, string>();

  beforeEach(() => {
    stored.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('reads saves from the first release', () => {
    stored.set('kitewake.save.1', FIRST_RELEASE_SAVE);
    const save = new SaveStore().load() as SaveData;
    const progress = new Progress(save);
    expect(save.at).toBe('cinder');
    expect(progress.shells).toBe(33);
    expect(progress.lampsLit).toBe(1);
    expect(progress.has('bell')).toBe(true);
    expect(progress.hintsSeen.has('sail')).toBe(true);
  });

  it('tells a mirror saved at zero from one never touched', () => {
    const progress = new Progress(JSON.parse(FIRST_RELEASE_SAVE) as SaveData);
    expect(progress.value('mir0')).toBe(0);
    expect(progress.value('mir1')).toBeUndefined();
  });

  it('round-trips and clears', () => {
    const store = new SaveStore();
    const save = JSON.parse(FIRST_RELEASE_SAVE) as SaveData;
    store.write(save);
    expect(store.load()).toEqual(save);
    store.clear();
    expect(store.load()).toBeNull();
  });

  it('treats damaged saves and blocked storage as no save', () => {
    stored.set('kitewake.save.1', '{oops');
    expect(new SaveStore().load()).toBeNull();
    vi.stubGlobal('localStorage', undefined);
    expect(new SaveStore().load()).toBeNull();
    expect(() => new SaveStore().clear()).not.toThrow();
  });
});
