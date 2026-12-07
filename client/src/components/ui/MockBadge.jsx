import { FlaskConical } from 'lucide-react';

// Shown wherever data comes from the local mock layer, so it is never mistaken for backend data.
export default function MockBadge({ label = 'Sample data', className = '' }) {
  return (
    <span title="This is mock data used for development. It is not from the backend." className={`badge border-dashed border-gold/60 bg-gold/10 text-gold ${className}`}>
      <FlaskConical size={11} />{label}
    </span>
  );
}
