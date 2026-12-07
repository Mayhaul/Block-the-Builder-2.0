import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Logo from '../components/ui/Logo';
import MockBadge from '../components/ui/MockBadge';
import { USE_MOCK_DATA } from '../config/env';

// Dirt-textured backdrop with an inventory-style card, shared by all auth pages.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="dirt-bg-blur flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6"><Logo /></div>
      <motion.div initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-full max-w-md">
        <div className="inv-title font-pixel">{title}</div>
        <div className="border-4 border-t-0 border-[#555] bg-panel p-6 shadow-block-lg">
          {subtitle && <p className="mb-5 text-sm text-mute">{subtitle}</p>}
          {USE_MOCK_DATA && <div className="mb-4"><MockBadge label="Dev mock mode: no real account is created" /></div>}
          {children}
        </div>
        {footer && <div className="mt-4 text-center text-sm text-stone-light">{footer}</div>}
      </motion.div>
      <Link to="/" className="mt-6 text-xs text-stone-light underline hover:text-white">← Back to the landing page</Link>
    </div>
  );
}
