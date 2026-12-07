import siteConfig from '../config/siteConfig';

export default function Footer({ className = '' }) {
  const links = [
    { label: 'GitHub', url: siteConfig.githubUrl },
    { label: 'LinkedIn', url: siteConfig.linkedinUrl },
    { label: 'Instagram', url: siteConfig.instagramUrl },
  ];
  return (
    <footer className={`mc-footer p-6 text-center ${className}`}>
      <p style={{ color: '#888', fontSize: 12 }}>
        Built by <span style={{ color: '#ffcc00' }}>{siteConfig.developerName}</span>
      </p>
      <div className="flex justify-center gap-4 mt-3">
        {links.map((l) => (
          <a
            key={l.label}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
            style={{ color: '#aaa', fontSize: 12 }}
          >
            {l.label}
          </a>
        ))}
      </div>
    </footer>
  );
}
