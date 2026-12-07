import { useState } from 'react';

export default function ImageWithFallback({ src, alt, fallback, imgStyle, className }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return <img src={src} alt={alt} style={imgStyle} className={className} onError={() => setFailed(true)} />;
}
