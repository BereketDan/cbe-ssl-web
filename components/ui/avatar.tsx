import { cn } from '@/lib/cn';

/* Align UI Avatar [1.1]. The file uses stock photos; until real staff
   photos exist this shows initials on a soft tone picked from the name.
   Pass src to show a photo instead. */
const tones = [
  'bg-[#FFECC0] text-[#984308]',
  'bg-[#CAC0FF] text-[#351A75]',
  'bg-[#C0EAFF] text-[#124B68]',
  'bg-[#C0D5FF] text-[#122368]',
  'bg-[#FFC0C5] text-[#681219]',
  'bg-[#C2F5DA] text-[#0B4627]',
] as const;

const sizes = {
  20: 'size-5 text-[9px]',
  24: 'size-6 text-[10px]',
  32: 'size-8 text-label-xs',
  40: 'size-10 text-label-sm',
  48: 'size-12 text-label-md',
  64: 'size-16 text-label-lg',
} as const;

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function Avatar({
  name,
  src,
  size = 40,
  className,
}: {
  name: string;
  src?: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const tone = tones[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % tones.length];
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-medium',
        sizes[size],
        !src && tone,
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
