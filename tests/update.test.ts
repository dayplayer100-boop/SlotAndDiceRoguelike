import { describe, expect, it } from 'vitest';
import { compare, latestRelease } from '../src/system/update';

const rel = (tag: string, extra: object = {}) => ({ tag_name: tag, name: tag, body: 'Neu\nCo-Authored-By: X <x@y>', published_at: '2026-12-14T10:00:00Z', html_url: `https://x/${tag}`, draft: false, assets: [{ name: 'a.apk', browser_download_url: `https://x/${tag}.apk` }], ...extra });

describe('update check', () => {
  it('picks the highest apk build and strips attribution lines', () => {
    const r = latestRelease([rel('apk-build-5'), rel('apk-build-9'), rel('v1.0'), rel('apk-build-12', { draft: true })])!;
    expect(r.build).toBe(9);
    expect(r.apkUrl).toBe('https://x/apk-build-9.apk');
    expect(r.notes).toBe('Neu');
  });
  it('compares against the installed build', () => {
    const r = latestRelease([rel('apk-build-9')]);
    expect(compare(r, 8).kind).toBe('new');
    expect(compare(r, 9).kind).toBe('current');
    expect(compare(null, 3).kind).toBe('current');
  });
});

import { chordTones, noteToMidi, parseBar, TRACKS } from '../src/game/music';

describe('music', () => {
  it('has 4 tracks whose sections, chords and lead bars all parse', () => {
    expect(Object.keys(TRACKS)).toHaveLength(4);
    for (const tr of Object.values(TRACKS)) {
      for (const p of tr.arrangement) expect(tr.sections[p.s], `${tr.title}:${p.s}`).toBeDefined();
      for (const sec of Object.values(tr.sections)) {
        expect(sec.lead.length).toBe(sec.chords.length);
        sec.chords.forEach((c) => expect(() => chordTones(c)).not.toThrow());
        sec.lead.forEach((b) => expect(() => parseBar(b)).not.toThrow());
      }
      for (const pat of [tr.kick, tr.snare, tr.hat]) expect(pat).toHaveLength(16);
    }
  });
  it('parses notes and held lengths', () => {
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('C#6')).toBe(85);
    expect(parseBar('E5 - - A5 . . G5 -')).toEqual([
      { step: 0, len: 6, midi: 76 }, { step: 6, len: 2, midi: 81 }, { step: 12, len: 4, midi: 79 },
    ]);
  });
});
