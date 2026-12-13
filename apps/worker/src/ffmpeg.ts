import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface ProbeResult {
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
}

export async function probeMedia(source: string): Promise<ProbeResult> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    source,
  ]);

  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
  };

  const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const durationRaw = parsed.format?.duration ? Number(parsed.format.duration) : null;

  return {
    durationSeconds:
      durationRaw !== null && Number.isFinite(durationRaw) ? durationRaw : null,
    width: videoStream?.width ?? null,
    height: videoStream?.height ?? null,
  };
}

export function buildTeeTarget(rtmpUrls: string[]): string {
  return rtmpUrls
    .map((url) => {
      const escaped = url.replace(/:/g, '\\:');
      return `[f=flv:onfail=ignore]${escaped}`;
    })
    .join('|');
}

export function buildRelayVideoFilter(opts: {
  maxHeight: number;
  showWatermark: boolean;
  brandName?: string;
  subtitlesPath?: string | null;
}): string {
  const filters: string[] = [`scale=-2:min(ih\\,${opts.maxHeight})`];
  if (opts.subtitlesPath) {
    const escaped = opts.subtitlesPath.replace(/[:'\\]/g, '\\$&');
    filters.push(`subtitles='${escaped}'`);
  }
  if (opts.showWatermark) {
    const label = (opts.brandName ?? 'Castwave').replace(/[:'\\]/g, '');
    filters.push(
      `drawtext=text='${label}':x=w-tw-24:y=h-th-24:fontsize=24:fontcolor=white@0.65:box=1:boxcolor=black@0.35:boxborderw=8`
    );
  }
  return filters.join(',');
}

export function spawnFfmpeg(args: string[]): {
  process: ReturnType<typeof spawn>;
  done: Promise<number>;
} {
  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderrTail = '';
  proc.stderr?.on('data', (chunk: Buffer) => {
    stderrTail = (stderrTail + chunk.toString('utf8')).slice(-2000);
  });

  const done = new Promise<number>((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0 || code === null) {
        resolve(0);
      } else {
        const err = new Error(`ffmpeg exited with code ${code}: ${stderrTail}`);
        reject(err);
      }
    });
  });

  return { process: proc, done };
}
