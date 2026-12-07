import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const SLOTS = [
  { tooltip: 'New Build', to: '/workspace/new', img: '/crafting-table.png', fallback: '🔨', alt: 'Crafting Table' },
  { tooltip: 'Steps to use', to: '/guide', img: '/enchanted-book.gif', fallback: '📖', alt: 'Enchanted Book' },
  { tooltip: 'Gallery', to: '/gallery', img: '/bookshelf.png', fallback: '📚', alt: 'Bookshelf' },
  { tooltip: 'Mods and sources', to: '/mods', img: '/brewing-stand.png', fallback: '⚗️', alt: 'Brewing Stand' },
];

function Slot({ slot, onSelect, onHover, onMove, onLeave }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className="inv-slot"
      onClick={() => onSelect(slot.to)}
      onMouseEnter={() => onHover(slot.tooltip)}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      {failed ? (
        slot.fallback
      ) : (
        <img src={slot.img} alt={slot.alt} onError={() => setFailed(true)} />
      )}
    </div>
  );
}

export default function InventoryOverlay({ onClose }) {
  const navigate = useNavigate();
  const [tip, setTip] = useState(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const go = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <div
      className="inventory-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div style={{ position: 'relative', maxWidth: 400, width: '90%' }}>
        <div className="inv-title">Inventory</div>
        <div className="inv-close" onClick={onClose}>✕</div>
        <div className="inventory-grid">
          {SLOTS.map((slot) => (
            <Slot
              key={slot.tooltip}
              slot={slot}
              onSelect={go}
              onHover={setTip}
              onMove={(e) => setPos({ x: e.clientX + 14, y: e.clientY - 10 })}
              onLeave={() => setTip(null)}
            />
          ))}
        </div>
      </div>
      {tip && (
        <div className="inv-tooltip" style={{ left: pos.x, top: pos.y }}>
          {tip}
        </div>
      )}
    </div>
  );
}
