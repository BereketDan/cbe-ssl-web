'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/* lg: sign-in screens (43×42 seal, 16px gap). md: sidebar (38×38, 10px gap).
   The seal is the Figma layer "image 592". Exported to public/brand/cbe-seal.png
   it shows as drawn; until then a drawn seal stands in, so there is never a
   broken image. */
const SEAL_SRC = '/brand/cbe-seal.png';

/* Gold coin on three cream petals, after the file's seal */
function SealDrawing({ size }: { size: number }) {
  const gradient = useId();
  const ridges = Array.from({ length: 36 }, (_, i) => (i * 360) / 36);
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 38 38" className="shrink-0">
      <defs>
        <radialGradient id={gradient} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#E9C46A" />
          <stop offset="60%" stopColor="#C9973F" />
          <stop offset="100%" stopColor="#9A6B22" />
        </radialGradient>
      </defs>
      {[0, 120, 240].map((a) => (
        <path
          key={a}
          transform={`rotate(${a} 19 19)`}
          d="M19 2.5c5.6 1.4 9.4 5.1 10.4 10.2-3.2-2.6-6.6-3.6-10.4-3.4-3.8-.2-7.2.8-10.4 3.4C9.6 7.6 13.4 3.9 19 2.5Z"
          fill="#F1E6CF"
          stroke="#E0CFAE"
          strokeWidth=".5"
        />
      ))}
      <circle cx="19" cy="19" r="10.2" fill={`url(#${gradient})`} />
      {ridges.map((a) => (
        <line key={a} x1="19" y1="9.3" x2="19" y2="10.4" transform={`rotate(${a} 19 19)`} stroke="#8A5E1C" strokeWidth=".45" />
      ))}
      <circle cx="19" cy="19" r="7.2" fill="none" stroke="#8A5E1C" strokeWidth=".4" opacity=".7" />
      <text x="19" y="21.6" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#6E4612" fontFamily="system-ui, sans-serif">
        10
      </text>
    </svg>
  );
}

function Seal({ width, height }: { width: number; height: number }) {
  const img = useRef<HTMLImageElement>(null);
  const [missing, setMissing] = useState(false);

  /* the image can fail before React is listening, so check once on load too */
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setMissing(true);
  }, []);

  if (missing || process.env.NEXT_PUBLIC_CBE_SEAL_AVAILABLE !== 'true') return <SealDrawing size={Math.max(width, height)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={img}
      src={SEAL_SRC}
      alt=""
      width={width}
      height={height}
      onError={() => setMissing(true)}
      className="shrink-0 object-contain"
    />
  );
}

export function CbeMark({ size = 'md', compact = false, className }: { size?: 'md' | 'lg'; compact?: boolean; className?: string }) {
  const lg = size === 'lg';
  return (
    <div role="img" aria-label="Commercial Bank of Ethiopia" className={cn('flex items-center', lg ? 'gap-4' : 'gap-2.5', className)}>
      <Seal width={lg ? 43 : 38} height={lg ? 42 : 38} />
      {!compact && (
        <div aria-hidden className="flex min-w-0 animate-[rise_300ms_ease-out_both] flex-col gap-1">
          <span lang="am" className="whitespace-nowrap text-[14px] font-bold leading-[19px] text-[#80571F]">
            የኢትዮጵያ ንግድ ባንክ
          </span>
          <span
            className={cn(
              'whitespace-nowrap uppercase text-black',
              lg ? 'text-paragraph-xs' : 'text-[11px] font-medium leading-3',
            )}
          >
            Commercial Bank of Ethiopia
          </span>
        </div>
      )}
    </div>
  );
}
