import React from 'react';
import { RotateCcw } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { EQ_BANDS, EQ_PRESETS } from '../lib/storage';

function buildCenteredTrackFill(value: number, min: number, max: number, active: boolean) {
  const zeroPct = ((0 - min) / (max - min)) * 100;
  const valPct = ((value - min) / (max - min)) * 100;
  const left = Math.min(zeroPct, valPct);
  const right = Math.max(zeroPct, valPct);
  const color = active ? 'var(--accent)' : 'var(--ink-muted)';
  return `linear-gradient(to right, var(--border-strong) 0%, var(--border-strong) ${left}%, ${color} ${left}%, ${color} ${right}%, var(--border-strong) ${right}%, var(--border-strong) 100%)`;
}

export const EqualizerPanel: React.FC = () => {
  const { settings, updateSettings, selectEqPreset, setEqBand } = usePlayer();

  // Full-bleed responsive coordinates inside viewBox 0..1000 x 0..120
  const vbW = 1000;
  const vbH = 120;
  const midY = vbH / 2;
  const padX = 56;
  const points = settings.eqGains.map((g, i) => {
    const x = padX + (i / (EQ_BANDS.length - 1)) * (vbW - padX * 2);
    const effective = settings.eqEnabled ? g : 0;
    const y = midY - (effective / 12) * 44;
    return { x, y };
  });

  const buildCurve = () => {
    if (points.length === 0) return '';
    let d = `M 0 ${points[0].y} L ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    d += ` L ${vbW} ${points[points.length - 1].y}`;
    return d;
  };

  const curvePath = buildCurve();

  return (
    <div className="space-y-5">
      {/* Header toggle */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[13.5px] font-semibold text-[var(--ink)]">5-Band Equalizer</div>
          <div className="text-[11.5px] text-[var(--ink-muted)] mt-0.5">
            Real-time Web Audio biquad filters
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => selectEqPreset('flat')}
            title="Reset flat"
            className="bouncy-tap p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            role="switch"
            aria-checked={settings.eqEnabled}
            onClick={() => updateSettings({ eqEnabled: !settings.eqEnabled })}
            className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${
              settings.eqEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--bg-surface-3)]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
                settings.eqEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Edge-to-edge Frequency Response Graph */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)]/65 overflow-hidden">
        <div className="relative h-[104px] w-full">
          <svg
            viewBox={`0 0 ${vbW} ${vbH}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full block"
          >
            {/* +12 / 0 / -12 dB gridlines */}
            <line x1="0" y1={midY - 44} x2={vbW} y2={midY - 44} stroke="var(--border)" strokeWidth="1.5" />
            <line
              x1="0"
              y1={midY}
              x2={vbW}
              y2={midY}
              stroke="var(--border-strong)"
              strokeDasharray="6 8"
              strokeWidth="1.5"
            />
            <line x1="0" y1={midY + 44} x2={vbW} y2={midY + 44} stroke="var(--border)" strokeWidth="1.5" />

            <path d={`${curvePath} L ${vbW} ${vbH} L 0 ${vbH} Z`} fill="var(--accent-soft)" />
            <path
              d={curvePath}
              fill="none"
              stroke={settings.eqEnabled ? 'var(--accent)' : 'var(--ink-muted)'}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>

          {/* Crisp non-distorted HTML node dots */}
          {points.map((p, i) => (
            <span
              key={i}
              style={{
                left: `${(p.x / vbW) * 100}%`,
                top: `${(p.y / vbH) * 100}%`,
                backgroundColor: settings.eqEnabled ? 'var(--accent)' : 'var(--ink-muted)',
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--bg-surface)] transition-all duration-150"
            />
          ))}

          {/* dB scale labels */}
          <span className="pointer-events-none absolute left-2 top-1.5 font-mono-num text-[9px] text-[var(--ink-muted)]/75">
            +12
          </span>
          <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono-num text-[9px] text-[var(--ink-muted)]/75">
            0
          </span>
          <span className="pointer-events-none absolute left-2 bottom-1.5 font-mono-num text-[9px] text-[var(--ink-muted)]/75">
            -12
          </span>
        </div>

        {/* Frequency axis ticks */}
        <div className="flex justify-between px-4 py-1.5 border-t border-[var(--border)] font-mono-num text-[10px] text-[var(--ink-muted)]">
          {EQ_BANDS.map((b) => (
            <span key={b.freq}>{b.label}</span>
          ))}
        </div>
      </div>

      {/* Presets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
            Presets ({EQ_PRESETS.length})
          </span>
          {settings.eqPresetId === 'custom' && (
            <span className="font-mono-num text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
              Custom
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {EQ_PRESETS.map((preset) => {
            const active = settings.eqPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => selectEqPreset(preset.id)}
                className={`bouncy-btn px-2 py-1.5 rounded-lg text-[11.5px] font-medium border truncate ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--ink-inverse)] border-[var(--ink)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface-2)]/40 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Band sliders with center-zero bi-directional fill */}
      <div className="space-y-3">
        {EQ_BANDS.map((band, i) => {
          const gain = settings.eqGains[i];
          return (
            <div key={band.freq} className="grid grid-cols-[44px_1fr_42px] items-center gap-3">
              <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                {band.label}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={gain}
                onChange={(e) => setEqBand(i, parseFloat(e.target.value))}
                className="cadence-slider w-full"
                style={{
                  background: buildCenteredTrackFill(gain, -12, 12, settings.eqEnabled),
                }}
                aria-label={`${band.label} gain`}
              />
              <span className="font-mono-num text-[11px] text-right text-[var(--ink-secondary)]">
                {gain > 0 ? `+${gain.toFixed(1)}` : gain.toFixed(1)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Preamp */}
      <div className="pt-3 border-t border-[var(--border)] grid grid-cols-[44px_1fr_42px] items-center gap-3">
        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Preamp</span>
        <input
          type="range"
          min={-6}
          max={6}
          step={0.5}
          value={settings.preamp}
          onChange={(e) => updateSettings({ preamp: parseFloat(e.target.value), eqEnabled: true })}
          className="cadence-slider w-full"
          style={{
            background: buildCenteredTrackFill(settings.preamp, -6, 6, settings.eqEnabled),
          }}
          aria-label="Preamp gain"
        />
        <span className="font-mono-num text-[11px] text-right text-[var(--ink-secondary)]">
          {settings.preamp > 0 ? `+${settings.preamp.toFixed(1)}` : settings.preamp.toFixed(1)}
        </span>
      </div>
    </div>
  );
};
