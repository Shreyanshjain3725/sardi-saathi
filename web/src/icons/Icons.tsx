import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
  color?: string;
}

/** Stitched needle-and-thread logo mark for Sardi Saathi */
export const NeedleMark: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path
      d="M5 25 C10 19, 14 23, 19 16 C22 12, 24 14, 27 9"
      stroke="#F2A93B"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeDasharray="3 3"
    />
    <path
      d="M9 23 L25 7"
      stroke="#F4EBDD"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <ellipse cx="23.5" cy="8.5" rx="1.2" ry="2.2" transform="rotate(45 23.5 8.5)" stroke="#1B1F3B" strokeWidth="1.2" fill="#F2A93B" />
    <circle cx="5" cy="25" r="2.2" fill="#F2A93B" />
  </svg>
);

export const QuiltIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
    <rect x="3" y="3" width="8" height="8" rx="1.5" />
    <rect x="13" y="3" width="8" height="8" rx="1.5" strokeDasharray="2.5 2" />
    <rect x="3" y="13" width="8" height="8" rx="1.5" strokeDasharray="2.5 2" />
    <rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor" fillOpacity="0.3" />
  </svg>
);

export const YarnBallIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="11.5" cy="12" r="8" />
    <path d="M5.5 9.5 C10 8, 14 11, 18.5 14" strokeDasharray="2.5 1.8" />
    <path d="M6.5 15.5 C10 13, 14 10, 17 6.5" />
    <path d="M18.5 16 C20.5 17.5, 21 19, 20 20.5" strokeLinecap="round" />
  </svg>
);

export const RouteIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
    <circle cx="6" cy="18" r="2.8" />
    <circle cx="18" cy="6" r="2.8" />
    <path d="M8.5 16 C12 14, 12 10, 15.5 8" strokeDasharray="3 2.5" strokeLinecap="round" />
  </svg>
);

export const ShelterIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11.5 L12 4 L21 11.5" />
    <path d="M5.5 10.5 V20 H18.5 V10.5" />
    <path d="M10 20 V14.5 H14 V20" />
  </svg>
);

export const PlusStitchIcon: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5 V19 M5 12 H19" />
  </svg>
);

export const CheckStitchIcon: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 12.5 L9.5 17.5 L19.5 6.5" />
  </svg>
);

export const AlertIcon: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3.5 L21 19.5 H3 Z" />
    <path d="M12 10 V14 M12 17 H12.01" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5 V12 L15.5 14" />
  </svg>
);

export const ShareIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="18" cy="5.5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="18.5" r="2.5" />
    <path d="M8.3 10.8 L15.7 6.7 M8.3 13.2 L15.7 17.3" />
  </svg>
);

export const DeskIcon: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20 H16 M12 16 V20" />
    <path d="M7 10 H10 L11.5 8 L13.5 12 L15 10 H17" strokeDasharray="100" />
  </svg>
);

export const MoreDotsIcon: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5.5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="18.5" cy="12" r="2" />
  </svg>
);
