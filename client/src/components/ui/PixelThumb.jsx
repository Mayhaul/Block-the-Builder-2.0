import { useMemo } from 'react';

const PALETTES = [
  ['#8b8b8b', '#6f6f6f', '#a5a5a5', '#555'],
  ['#6b4226', '#8b5a2b', '#4f2f19', '#7a4e2b'],
  ['#5d8a3a', '#3f6026', '#8cc063', '#6b4226'],
  ['#c9a66b', '#b08a4e', '#e0c58f', '#8b6b3a'],
  ['#3d5a80', '#5b7fa8', '#8b8b8b', '#2a3f5a'],
];

function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000; };
}

// Deterministic block-pattern placeholder used when no real thumbnail exists.
export default function PixelThumb({ seed = 'x', className = '' }) {
  const cells = useMemo(() => {
    const rnd = seeded(String(seed));
    const pal = PALETTES[Math.floor(rnd() * PALETTES.length)];
    const cols = 16, rows = 9;
    return Array.from({ length: cols * rows }, (_, i) => {
      const y = Math.floor(i / cols);
      const skyline = 3 + Math.floor(rnd() * 5);
      return y >= skyline ? pal[Math.floor(rnd() * pal.length)] : (y < 2 ? '#1d1a14' : '#26211a');
    });
  }, [seed]);

  return (
    <div className={`grid aspect-video w-full grid-cols-[repeat(16,1fr)] overflow-hidden bg-panel2 ${className}`} aria-hidden="true">
      {cells.map((c, i) => <span key={i} style={{ background: c }} />)}
    </div>
  );
}
