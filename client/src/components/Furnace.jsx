import { useEffect, useRef } from 'react';
import { fireSound, safePlay } from '../utils/sounds';

// Tracks which furnaces are visible so the fire sound plays only while at least one is on screen.
const visibleFurnaces = new Set();

export default function Furnace({ alt = 'Furnace' }) {
  const imgRef = useRef(null);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) visibleFurnaces.add(el);
        else visibleFurnaces.delete(el);
        if (visibleFurnaces.size > 0) safePlay(fireSound);
        else fireSound.pause();
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      visibleFurnaces.delete(el);
      if (visibleFurnaces.size === 0) fireSound.pause();
    };
  }, []);

  return (
    <div className="furnace-container">
      <div className="furnace-glow" />
      <img
        ref={imgRef}
        src="/furnace-burning.gif"
        alt={alt}
        className="furnace-img"
        onError={(e) => {
          e.currentTarget.style.background = '#ff8c00';
        }}
      />
    </div>
  );
}
