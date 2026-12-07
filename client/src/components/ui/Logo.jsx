import { Link } from 'react-router-dom';

export default function Logo({ to = '/', compact = false }) {
  return (
    <Link to={to} className="group flex items-center gap-2.5" aria-label="Block-the-Builder home">
      <span className="h-14 w-14 border-black/60">
        <img src="../../../public/BTB_LOGO.png" alt="logo" />
      </span>
      {!compact && (
        <span className="font-pixel text-lg leading-none text-gold-soft" style={{ textShadow: '2px 2px 0 #3a2a00' }}>
          Block-the-Builder <span className="text-moss-light">2.0</span>
        </span>
      )}
    </Link>
  );
}
