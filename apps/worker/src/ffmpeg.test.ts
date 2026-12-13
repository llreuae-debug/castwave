import { describe, expect, it } from 'vitest';
import { buildRelayVideoFilter, buildTeeTarget } from './ffmpeg.js';

describe('ffmpeg helpers', () => {
  it('formats multiple RTMP destinations with onfail=ignore', () => {
    const out = buildTeeTarget([
      'rtmp://localhost:1936/live/key1',
      'rtmp://localhost:1937/live/key2',
    ]);
    expect(out).toBe(
      '[f=flv:onfail=ignore]rtmp\\://localhost\\:1936/live/key1|[f=flv:onfail=ignore]rtmp\\://localhost\\:1937/live/key2'
    );
  });

  it('adds Castwave watermark on Free plan and omits it when remove_watermark is active', () => {
    const freeFilter = buildRelayVideoFilter({ maxHeight: 720, showWatermark: true });
    expect(freeFilter).toContain('scale=-2:min(ih\\,720)');
    expect(freeFilter).toContain("drawtext=text='Castwave'");

    const paidFilter = buildRelayVideoFilter({ maxHeight: 1080, showWatermark: false });
    expect(paidFilter).toBe('scale=-2:min(ih\\,1080)');

    const srtFilter = buildRelayVideoFilter({
      maxHeight: 1080,
      showWatermark: false,
      subtitlesPath: '/tmp/captions.srt',
    });
    expect(srtFilter).toContain("subtitles='/tmp/captions.srt'");
  });
});
