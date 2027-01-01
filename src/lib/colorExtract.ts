const rgbCache = new Map<string, string>();

/**
 * Samples a muted, tasteful accent RGB triplet from an album cover image
 * (or parses a fallback hex gradient) for the Now Playing ambient glow.
 */
export function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}

export async function extractDominantRgb(artUrl: string | undefined, fallbackHex?: string): Promise<string> {
  if (!artUrl) {
    return fallbackHex ? hexToRgbString(fallbackHex) : '200, 75, 49';
  }
  const cached = rgbCache.get(artUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no ctx');
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (max + min) / 510;
          // Favor rich mid-tone colors over pure white/black backgrounds
          const lumWeight = 1 - Math.abs(lum - 0.45) * 1.6;
          const w = Math.max(0.1, (sat * 2.2 + 0.25) * Math.max(0.1, lumWeight));

          rSum += r * w;
          gSum += g * w;
          bSum += b * w;
          weightSum += w;
        }

        if (weightSum > 0) {
          const r = Math.round(rSum / weightSum);
          const g = Math.round(gSum / weightSum);
          const b = Math.round(bSum / weightSum);
          const rgb = `${r}, ${g}, ${b}`;
          rgbCache.set(artUrl, rgb);
          resolve(rgb);
          return;
        }
      } catch {
        // tainted canvas or decode error
      }
      resolve(fallbackHex ? hexToRgbString(fallbackHex) : '200, 75, 49');
    };
    img.onerror = () => resolve(fallbackHex ? hexToRgbString(fallbackHex) : '200, 75, 49');
    img.src = artUrl;
  });
}
