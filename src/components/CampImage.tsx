import { useState } from 'react';
import { Stethoscope } from 'lucide-react';

interface CampImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function CampImage({ src, alt, className = '', fallbackLabel }: CampImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E7F0EE] text-[#0F766E] px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Stethoscope className="w-8 h-8 mb-2 opacity-75" strokeWidth={1.6} />
        {fallbackLabel && (
          <span className="text-xs font-medium text-[#10231F]">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
