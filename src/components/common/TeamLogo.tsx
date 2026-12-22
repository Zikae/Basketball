import React, { useState } from 'react';

const FAILED_LOGO_CACHE = new Set<string>();

interface TeamLogoProps {
  logoUrl?: string;
  abbr: string;
  name: string;
  primaryColor: string;
  secondaryColor?: string;
  size?: number;
  className?: string;
}

export const TeamLogo: React.FC<TeamLogoProps> = ({
  logoUrl,
  abbr,
  name,
  primaryColor,
  secondaryColor = '#E2E8F0',
  size = 36,
  className = '',
}) => {
  const [failed, setFailed] = useState<boolean>(
    !logoUrl || FAILED_LOGO_CACHE.has(logoUrl),
  );

  if (logoUrl && !failed) {
    return (
      <div
        className={`shrink-0 flex items-center justify-center overflow-hidden ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={logoUrl}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            FAILED_LOGO_CACHE.add(logoUrl);
            setFailed(true);
          }}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  const fontSize = Math.max(9, Math.round(size * (abbr.length > 3 ? 0.27 : 0.34)));

  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-md border border-white/15 select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${primaryColor} 0%, #0f172a 100%)`,
      }}
      title={name}
      aria-label={`${name} crest`}
    >
      <span
        className="font-display font-bold tracking-tight leading-none"
        style={{ fontSize, color: secondaryColor === '#111111' ? '#F8FAFC' : '#FFFFFF' }}
      >
        {abbr.slice(0, 4)}
      </span>
    </div>
  );
};
