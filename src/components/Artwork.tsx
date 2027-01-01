import React, { useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { generateSleeveGradient } from '../lib/format';

interface ArtworkProps {
  src?: string;
  alt: string;
  gradient?: [string, string, string];
  className?: string;
  rounded?: string;
  showMonogram?: boolean;
}

export const Artwork: React.FC<ArtworkProps> = ({
  src,
  alt,
  gradient,
  className = 'w-12 h-12',
  rounded = 'rounded-lg',
  showMonogram = false,
}) => {
  const isDataUri = Boolean(src && src.startsWith('data:'));
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const failed = Boolean(src && failedSrc === src);
  const isLoaded = Boolean(
    src &&
      (isDataUri ||
        loadedSrc === src ||
        (imgRef.current?.complete && imgRef.current.naturalWidth > 0 && imgRef.current.getAttribute('src') === src))
  );

  const colors = gradient || generateSleeveGradient(alt || 'cadence');
  const initials = (alt || 'C')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`relative overflow-hidden shrink-0 select-none ${rounded} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${colors[0]} 0%, ${colors[1]} 65%, ${colors[2]} 100%)`,
      }}
    >
      {/* Subtle geometric vinyl motif on fallback sleeves */}
      {(!src || failed) && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="absolute w-[74%] h-[74%] rounded-full border border-white/15" />
          <div className="absolute w-[46%] h-[46%] rounded-full border border-white/20" />
          {showMonogram ? (
            <span className="font-serif-display text-white/90 text-xl tracking-wide drop-shadow-sm">
              {initials}
            </span>
          ) : (
            <Disc3 className="w-[38%] h-[38%] text-white/70 stroke-[1.5]" />
          )}
        </div>
      )}

      {src && !failed && (
        <img
          key={src}
          ref={imgRef}
          src={src}
          alt={alt}
          loading={isDataUri ? 'eager' : 'lazy'}
          decoding={isDataUri ? 'sync' : 'async'}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
          className={`relative z-[1] w-full h-full object-cover ${
            isDataUri ? 'opacity-100' : `transition-opacity duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`
          }`}
        />
      )}

      {/* Ultra-fine inner edge sheen like a printed record jacket */}
      <div
        className={`pointer-events-none absolute inset-0 z-[2] ${rounded} ring-1 ring-inset ring-black/10 dark:ring-white/10`}
      />
    </div>
  );
};
