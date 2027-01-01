import type { LyricLine } from '../types';

const TIME_TAG_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

export function parseLyrics(raw: string | undefined): { lines: LyricLine[]; synced: boolean } {
  if (!raw || !raw.trim()) return { lines: [], synced: false };

  const rawLines = raw.split(/\r?\n/);
  const timed: LyricLine[] = [];
  const plain: LyricLine[] = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Skip LRC metadata tags like [ar:...], [ti:...], [al:...], [by:...]
    if (/^\[(ar|ti|al|au|by|offset|re|ve):/i.test(trimmed)) continue;

    const tags = Array.from(trimmed.matchAll(TIME_TAG_RE));
    if (tags.length > 0) {
      const text = trimmed.replace(TIME_TAG_RE, '').trim();
      for (const m of tags) {
        const min = parseInt(m[1], 10);
        const sec = parseInt(m[2], 10);
        const msRaw = m[3] || '0';
        const ms = msRaw.length === 1 ? parseInt(msRaw, 10) * 100 : msRaw.length === 2 ? parseInt(msRaw, 10) * 10 : parseInt(msRaw, 10);
        timed.push({ time: min * 60 + sec + ms / 1000, text: text || '•' });
      }
    } else {
      plain.push({ time: -1, text: trimmed });
    }
  }

  if (timed.length >= 2) {
    timed.sort((a, b) => a.time - b.time);
    return { lines: timed, synced: true };
  }

  return { lines: plain, synced: false };
}

export function findActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= currentTime + 0.15) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}
