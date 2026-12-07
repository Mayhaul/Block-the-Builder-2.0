import sources from '../data/sources';

export default function Sources() {
  return (
    <div className="dirt-bg-blur font-pixel" style={{ minHeight: '100%' }}>
      <div className="px-4 py-12 max-w-3xl mx-auto" style={{ minHeight: 'calc(100vh - 80px)' }}>
        <h2 className="heading-gold mb-8 text-center" style={{ fontSize: 28 }}>Download Mods &amp; Sources</h2>
        <div className="space-y-4">
          {sources.map((s) => (
            <div key={s.name} className="source-card">
              <h3 style={{ color: '#ffcc00', fontSize: 16 }}>{s.name}</h3>
              <p style={{ color: '#aaa', fontSize: 12, marginTop: 4 }}>{s.desc}</p>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mc-btn mt-3 inline-block"
                style={{ fontSize: 12 }}
              >
                Download →
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
