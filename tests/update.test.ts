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
