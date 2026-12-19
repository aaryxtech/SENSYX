import React from 'react';

export const SonnixxLogoMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true" shapeRendering="crispEdges">
    {/* Top yellow/amber bar */}
    <rect x="6" y="2" width="12" height="4" fill="#FBBF36" />
    <rect x="18" y="2" width="4" height="4" fill="#F78F2E" />
    {/* Upper left coral/orange curve */}
    <rect x="4" y="6" width="5" height="5" fill="#F4A130" />
    <rect x="2" y="10" width="6" height="4" fill="#EF6538" />
    {/* Center diagonal step */}
    <rect x="6" y="12" width="10" height="4" fill="#F68A2E" />
    <rect x="14" y="12" width="8" height="4" fill="#EF5A38" />
    {/* Lower right coral drop */}
    <rect x="18" y="15" width="6" height="5" fill="#F16A39" />
    <rect x="14" y="20" width="6" height="5" fill="#F58D2F" />
    {/* Bottom yellow/coral bar */}
    <rect x="4" y="21" width="11" height="4" fill="#EC5839" />
    <rect x="6" y="17" width="4" height="4" fill="#FCBF38" />
    <rect x="19" y="6" width="4" height="4" fill="#F4B93A" />
  </svg>
);

export const PixelFlag: React.FC<{ className?: string }> = ({ className = 'w-10 h-11' }) => (
  <svg viewBox="0 0 36 40" className={className} aria-hidden="true" shapeRendering="crispEdges">
    {/* Pole & base (anchored) */}
    <rect x="4" y="34" width="10" height="3" fill="#2A2623" />
    <rect x="7" y="4" width="3" height="32" fill="#2A2623" />
    {/* Waving pixel flag */}
    <g className="snx-flag-hero">
      <rect x="10" y="6" width="8" height="4" fill="#F38D2C" />
      <rect x="10" y="10" width="14" height="4" fill="#F6812C" />
      <rect x="10" y="14" width="12" height="4" fill="#FBB935" />
      <g className="snx-flag-hero-tip">
        <rect x="18" y="8" width="9" height="4" fill="#EF5A37" />
        <rect x="22" y="12" width="7" height="4" fill="#ED5335" />
        <rect x="20" y="16" width="7" height="2" fill="#EF6438" />
      </g>
    </g>
  </svg>
);

export const PixelBalloon: React.FC<{ className?: string }> = ({ className = 'w-28 h-36' }) => (
  <svg
    viewBox="0 0 40 52"
    className={`${className} snx-balloon-float`}
    aria-hidden="true"
    shapeRendering="crispEdges"
  >
    {/* Top cap */}
    <rect x="14" y="2" width="12" height="3" fill="#F37B2D" />
    <rect x="17" y="2" width="6" height="3" fill="#F9C137" />
    {/* Row 2 */}
    <rect x="8" y="5" width="6" height="4" fill="#ED5135" />
    <rect x="14" y="5" width="5" height="4" fill="#F89B2D" />
    <rect x="19" y="5" width="4" height="4" fill="#FCD03D" />
    <rect x="23" y="5" width="5" height="4" fill="#F6832C" />
    <rect x="28" y="5" width="4" height="4" fill="#ED5135" />
    {/* Row 3 (widest) */}
    <rect x="5" y="9" width="5" height="9" fill="#E84933" />
    <rect x="10" y="9" width="5" height="9" fill="#F78D2E" />
    <rect x="15" y="9" width="10" height="9" fill="#FBC436" />
    <rect x="25" y="9" width="5" height="9" fill="#F26C31" />
    <rect x="30" y="9" width="5" height="9" fill="#E64632" />
    {/* Highlight pixels */}
    <rect x="16" y="11" width="3" height="5" fill="#FFE066" className="snx-balloon-glow" />
    {/* Row 4 */}
    <rect x="7" y="18" width="5" height="6" fill="#EB4F34" />
    <rect x="12" y="18" width="5" height="6" fill="#F6832C" />
    <rect x="17" y="18" width="6" height="6" fill="#FBC035" />
    <rect x="23" y="18" width="5" height="6" fill="#F36E31" />
    <rect x="28" y="18" width="5" height="6" fill="#E34431" />
    {/* Taper */}
    <rect x="10" y="24" width="5" height="4" fill="#E84933" />
    <rect x="15" y="24" width="10" height="4" fill="#F5802D" />
    <rect x="25" y="24" width="5" height="4" fill="#DF4230" />
    <rect x="13" y="28" width="14" height="3" fill="#EC5736" />
    <rect x="17" y="28" width="6" height="3" fill="#F8A82F" />
    {/* Little glowing burner flame */}
    <rect x="18" y="32" width="4" height="3" fill="#FFCE45" className="snx-balloon-glow" />
    {/* Ropes */}
    <rect x="15" y="31" width="2" height="6" fill="#5A3928" />
    <rect x="23" y="31" width="2" height="6" fill="#5A3928" />
    {/* Basket */}
    <rect x="14" y="37" width="12" height="3" fill="#F7BA38" />
    <rect x="14" y="40" width="3" height="6" fill="#E69E2D" />
    <rect x="17" y="40" width="2" height="5" fill="#2A2421" />
    <rect x="19" y="40" width="2" height="6" fill="#F7BA38" />
    <rect x="21" y="40" width="2" height="5" fill="#2A2421" />
    <rect x="23" y="40" width="3" height="6" fill="#D98A28" />
    <rect x="15" y="46" width="10" height="2" fill="#B96F24" />
  </svg>
);

export const PixelCatOnBlocks: React.FC<{ className?: string }> = ({ className = 'w-48 h-24' }) => (
  <svg viewBox="0 0 180 86" className={className} aria-hidden="true" shapeRendering="crispEdges">
    {/* Animated Pixel Cat */}
    <g className="snx-cat-breathe">
      {/* Curling tail (animated wag) */}
      <g className="snx-cat-tail">
        <rect x="54" y="42" width="10" height="5" fill="#24211E" />
        <rect x="61" y="36" width="5" height="8" fill="#24211E" />
        <rect x="58" y="32" width="5" height="5" fill="#24211E" />
      </g>
      {/* Ears */}
      <rect x="34" y="14" width="5" height="6" fill="#24211E" />
      <rect x="46" y="14" width="5" height="6" fill="#24211E" />
      {/* Head */}
      <rect x="31" y="20" width="23" height="14" fill="#24211E" />
      {/* Little glowing eyes (animated blink) */}
      <g className="snx-cat-blink">
        <rect x="34" y="24" width="3" height="3" fill="#FBC436" />
        <rect x="43" y="24" width="3" height="3" fill="#FBC436" />
      </g>
      {/* Nose */}
      <rect x="39" y="28" width="2" height="2" fill="#F06B3A" />
      {/* Body */}
      <rect x="36" y="34" width="18" height="14" fill="#24211E" />
      <rect x="30" y="39" width="6" height="9" fill="#24211E" />
      {/* Paws */}
      <rect x="28" y="45" width="4" height="3" fill="#24211E" />
      <rect x="48" y="46" width="6" height="2" fill="#24211E" />
    </g>

    {/* Yellow/Orange Stepped Blocks (anchored flush on divider) */}
    <rect x="0" y="48" width="76" height="18" fill="#FBB931" />
    <rect x="0" y="66" width="90" height="20" fill="#F5A62B" />
    <rect x="76" y="54" width="78" height="32" fill="#EF6438" />
    <rect x="76" y="54" width="24" height="8" fill="#F47D3A" />
    <rect x="148" y="66" width="32" height="20" fill="#F47E32" />
  </svg>
);

export const HorizonBlocksLeft: React.FC<{ className?: string }> = ({ className = 'w-52 h-14' }) => (
  <svg viewBox="0 0 210 52" className={className} aria-hidden="true" shapeRendering="crispEdges">
    <rect x="0" y="4" width="76" height="48" fill="#F58632" />
    <rect x="76" y="20" width="36" height="32" fill="#EF6238" />
    <rect x="112" y="34" width="22" height="18" fill="#F7A734" />
    <rect x="134" y="24" width="46" height="28" fill="#FBBF36" />
    <rect x="166" y="34" width="14" height="18" fill="#F49A2B" />
  </svg>
);

export const HorizonCastleRight: React.FC<{ className?: string }> = ({ className = 'w-52 h-24' }) => (
  <svg viewBox="0 0 180 86" className={className} aria-hidden="true" shapeRendering="crispEdges">
    {/* Small Coral/Red Factory Building */}
    <rect x="20" y="42" width="10" height="18" fill="#DF4C31" />
    <rect x="18" y="38" width="14" height="4" fill="#F6892E" />
    <rect x="20" y="54" width="54" height="32" fill="#EB5A34" />
    <rect x="30" y="48" width="12" height="6" fill="#F68B2E" />
    <rect x="46" y="48" width="12" height="6" fill="#F68B2E" />
    <rect x="62" y="48" width="12" height="6" fill="#F68B2E" />
    {/* Factory Windows */}
    <rect x="28" y="62" width="8" height="10" fill="#FBC036" />
    <rect x="44" y="62" width="8" height="10" fill="#FBC036" />
    <rect x="60" y="62" width="8" height="10" fill="#2D2724" />
    <rect x="28" y="76" width="8" height="10" fill="#9E3323" />

    {/* Blue Pixel Castle */}
    {/* Flag */}
    <rect x="116" y="8" width="3" height="20" fill="#2D3338" />
    <g className="snx-flag-castle">
      <rect x="119" y="10" width="10" height="5" fill="#EF5A37" />
      <rect x="122" y="15" width="9" height="4" fill="#F78F2E" />
    </g>
    {/* Upper tower */}
    <rect x="104" y="28" width="6" height="6" fill="#469CE3" />
    <rect x="114" y="28" width="8" height="6" fill="#469CE3" />
    <rect x="126" y="28" width="6" height="6" fill="#469CE3" />
    <rect x="104" y="34" width="28" height="22" fill="#3C8BD6" />
    <rect x="114" y="38" width="8" height="10" fill="#7EC6F4" />
    <rect x="116" y="40" width="4" height="6" fill="#1F4D80" />
    {/* Lower base battlements */}
    <rect x="88" y="50" width="8" height="6" fill="#4A9CE3" />
    <rect x="100" y="50" width="8" height="6" fill="#4A9CE3" />
    <rect x="128" y="50" width="8" height="6" fill="#4A9CE3" />
    <rect x="140" y="50" width="8" height="6" fill="#4A9CE3" />
    <rect x="88" y="56" width="60" height="30" fill="#469BE3" />
    {/* Side stripes */}
    <rect x="88" y="56" width="6" height="30" fill="#3175B8" />
    <rect x="142" y="56" width="6" height="30" fill="#3175B8" />
    {/* Inner light wall + gate */}
    <rect x="98" y="62" width="40" height="24" fill="#82C6F5" />
    <rect x="108" y="70" width="20" height="16" fill="#2A629B" />
    <rect x="112" y="74" width="12" height="12" fill="#469BE3" />
    <rect x="102" y="65" width="4" height="6" fill="#2A629B" />
    <rect x="130" y="65" width="4" height="6" fill="#2A629B" />
    {/* Small orange accent block next to castle */}
    <rect x="154" y="76" width="10" height="10" fill="#FBB935" />
  </svg>
);

export const PixelSparkle: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
      fill="#F5C04F"
    />
  </svg>
);

// 4 Featured Module Card Icons (100% matching the attached image)
export const VisionCardIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
    <path d="M6 17V9a2 2 0 0 1 2-2h8" stroke="#1E1C1A" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M50 17V9a2 2 0 0 0-2-2h-8" stroke="#1E1C1A" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M6 39v8a2 2 0 0 0 2 2h8" stroke="#1E1C1A" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M50 39v8a2 2 0 0 1-2 2h-8" stroke="#1E1C1A" strokeWidth="2.4" strokeLinecap="round" />
    <path
      d="M10 28c4.5-8 11-12 18-12s13.5 4 18 12c-4.5 8-11 12-18 12s-13.5-4-18-12Z"
      fill="#FCF9F4"
      stroke="#1E1C1A"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <circle cx="28" cy="28" r="7" fill="#E8E1D4" stroke="#1E1C1A" strokeWidth="2" />
    <circle cx="28" cy="28" r="3.4" fill="#1E1C1A" />
    <circle cx="26.5" cy="26.5" r="1.3" fill="#FCF9F4" />
  </svg>
);

export const EchoCardIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
    {/* Document behind */}
    <path
      d="M24 12h15l9 9v24a2 2 0 0 1-2 2H24a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z"
      fill="#FCF9F4"
      stroke="#1E1C1A"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <path d="M39 12v9h9" stroke="#1E1C1A" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M27 29h15M27 35h15M27 41h10" stroke="#1E1C1A" strokeWidth="2.1" strokeLinecap="round" />
    {/* Coral/orange sound wave bars */}
    <rect x="6" y="24" width="3" height="8" rx="1.5" fill="#F06A38" />
    <rect x="11" y="19" width="3" height="18" rx="1.5" fill="#EF5A35" />
    <rect x="16" y="14" width="3" height="28" rx="1.5" fill="#F38330" />
    <rect x="21" y="20" width="3" height="16" rx="1.5" fill="#EC5736" />
  </svg>
);

export const ReadCardIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
    {/* Open book */}
    <path
      d="M6 15c0-1.5 1.2-2.5 2.6-2.2 6.8 1 13.8 3.2 19.4 6.7V44c-5.6-3.2-12.6-5.2-19.4-6.2A2.6 2.6 0 0 1 6 35.2V15Z"
      fill="#FCF9F4"
      stroke="#1E1C1A"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M50 15c0-1.5-1.2-2.5-2.6-2.2-6.8 1-13.8 3.2-19.4 6.7V44c5.6-3.2 12.6-5.2 19.4-6.2A2.6 2.6 0 0 0 50 35.2V15Z"
      fill="#FCF9F4"
      stroke="#1E1C1A"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Orange inner page highlights */}
    <path d="M12 20c4.5.8 9 2.2 12.5 4M12 26c4.5.8 9 2.2 12.5 4M12 32c3.5.6 7 1.6 10 2.8" stroke="#EF6437" strokeWidth="2" strokeLinecap="round" />
    <path d="M44 20c-4.5.8-9 2.2-12.5 4M44 26c-4.5.8-9 2.2-12.5 4" stroke="#1E1C1A" strokeWidth="1.9" strokeLinecap="round" />
    {/* Magnifying glass */}
    <circle cx="38" cy="36" r="8" fill="#FCF9F4" stroke="#1E1C1A" strokeWidth="2.4" />
    <path d="M44 42l6 6" stroke="#1E1C1A" strokeWidth="2.8" strokeLinecap="round" />
  </svg>
);

export const VoiceCardIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
    {/* Side orange wave bars */}
    <rect x="7" y="21" width="2.8" height="10" rx="1.4" fill="#F27932" />
    <rect x="12" y="16" width="2.8" height="20" rx="1.4" fill="#EF5A35" />
    <rect x="41.2" y="16" width="2.8" height="20" rx="1.4" fill="#EF5A35" />
    <rect x="46.2" y="21" width="2.8" height="10" rx="1.4" fill="#F27932" />
    {/* Mic capsule */}
    <rect x="21" y="9" width="14" height="24" rx="7" fill="#FCF9F4" stroke="#1E1C1A" strokeWidth="2.4" />
    <path d="M24 16h8M24 21h8M24 26h8" stroke="#EF6437" strokeWidth="2" strokeLinecap="round" />
    {/* Cradle & stand */}
    <path d="M16 27a12 12 0 0 0 24 0" stroke="#1E1C1A" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M28 39v8M21 47h14" stroke="#1E1C1A" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);
