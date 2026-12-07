// Three pixel blocks pulsing in sequence (Minecraft-flavoured loading indicator).
export default function Spinner({ label = 'Loading', className = '' }) {
  return (
    <div className={`flex items-center gap-2 text-mute ${className}`} role="status" aria-label={label}>
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 bg-moss-light animate-block-load" style={{ animationDelay: `${i * 0.18}s` }} />)}
      </div>
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function FullScreenLoader({ label = 'Loading…' }) {
  return <div className="flex h-screen items-center justify-center bg-ground"><Spinner label={label} /></div>;
}
