export function formatTime(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number | undefined): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatSampleRate(hz: number | undefined): string {
  if (!hz || !Number.isFinite(hz)) return '';
  return `${(hz / 1000).toFixed(hz % 1000 === 0 ? 0 : 1)} kHz`;
}

export function parseLocalFilename(fileName: string): {
  title: string;
  artist: string;
  trackNumber?: number;
  format: string;
} {
  const dot = fileName.lastIndexOf('.');
  const format = dot >= 0 ? fileName.slice(dot + 1).toUpperCase() : 'AUDIO';
  let base = (dot >= 0 ? fileName.slice(0, dot) : fileName).replace(/_/g, ' ').trim();
  let trackNumber: number | undefined;

  const numMatch = base.match(/^(\d{1,3})\s*(?:[.\-–—)]|\s)\s*(.+)$/);
  if (numMatch && parseInt(numMatch[1], 10) > 0 && parseInt(numMatch[1], 10) < 200) {
    trackNumber = parseInt(numMatch[1], 10);
    base = numMatch[2].trim();
  }

  let artist = 'Local File';
  let title = base;
  const parts = base.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    artist = parts[0].trim();
    title = parts.slice(1).join(' – ').trim();
  }
  return { title: title || fileName, artist, trackNumber, format };
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Late night session';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'After hours';
}

export function getModKeyLabel(): string {
  if (typeof navigator === 'undefined') return 'Ctrl';
  return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';
}

export function generateSleeveGradient(seed: string): [string, string, string] {
  const palettes: Array<[string, string, string]> = [
    ['#3B2620', '#7D3B2A', '#D98C62'], // Burnt Sienna
    ['#1C262B', '#33515E', '#8CB0B5'], // Coastal Slate
    ['#272520', '#5E533F', '#C7B28E'], // Warm Linen
    ['#2A1E24', '#6E3B4E', '#C48A94'], // Dusty Plum
    ['#1D2821', '#385742', '#95B59B'], // Studio Sage
    ['#26211B', '#6B4E2E', '#D8AE68'], // Amber Ochre
    ['#202129', '#454863', '#9EA1BE'], // Ink Indigo
    ['#2E1E1B', '#8C3527', '#E07B5B'], // Pressed Vermilion
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return palettes[Math.abs(hash) % palettes.length];
}
