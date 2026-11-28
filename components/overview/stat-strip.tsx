import { Fragment, type ReactNode } from 'react';
import { RiInformationFill } from '@remixicon/react';
import { CountUp } from '@/components/ui/count-up';
import { stats } from '@/lib/data/overview';
import { cn } from '@/lib/cn';

/* "Top Statistic": three figures 28px apart with 48px dividers, 24px above
   and below. Overview passes nothing and gets its own figures; other pages
   pass items. note is the optional 11px line under the figure. */
export type StatItem = { label: ReactNode; value: ReactNode; caption?: ReactNode; note?: ReactNode };

export function trendCaption(delta: string, comparison: string, trend: 'up' | 'down') {
  return (
    <>
      <span className={trend === 'up' ? 'text-state-success' : 'text-state-error'}>{delta}</span> {comparison}
    </>
  );
}

const overviewItems: StatItem[] = stats.map((s) => ({
  label: s.label,
  value: s.value,
  caption: trendCaption(s.delta, s.comparison, s.trend),
}));

export function StatStrip({ items = overviewItems, className }: { items?: readonly StatItem[]; className?: string }) {
  return (
    <section
      aria-label="Key figures"
      className={cn('flex flex-col gap-4 border-b border-stroke-soft-200 py-6 sm:flex-row sm:items-center sm:gap-7', className)}
    >
      {items.map((stat, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden className={cn('hidden w-px shrink-0 bg-stroke-soft-200 sm:block', stat.note ? 'h-[74px]' : 'h-12')} />}
          <div
            className={cn('flex min-w-0 flex-1 animate-[rise_400ms_ease-out_both] flex-col', stat.note ? 'gap-2' : 'gap-1')}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="text-label-xs text-text-sub-600">{stat.label}</div>
            <p className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-display text-[20px] font-medium leading-7 text-text-strong-950">
                {typeof stat.value === 'string' ? <CountUp value={stat.value} /> : stat.value}
              </span>
              {stat.caption && <span className="text-label-xs text-text-sub-600">{stat.caption}</span>}
            </p>
            {stat.note && <p className="text-subheading-2xs font-medium normal-case tracking-normal text-text-sub-600">{stat.note}</p>}
          </div>
        </Fragment>
      ))}
    </section>
  );
}

/* Title row used by every dashboard card: grey label, info mark, big figure */
export function CardTitle({
  title,
  value,
  caption,
  info = true,
  captionClassName,
}: {
  title: string;
  value?: string;
  caption?: ReactNode;
  info?: boolean;
  captionClassName?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h2 className="flex items-center gap-1 text-label-sm text-text-sub-600">
        {title}
        {info && <RiInformationFill aria-hidden className="size-4 text-text-disabled-300" />}
      </h2>
      {value && (
        <p className="flex items-baseline gap-1.5">
          <span className="font-display text-title-h5 text-text-strong-950">
            <CountUp value={value} />
          </span>
          {caption && <span className={cn('text-label-xs text-text-sub-600', captionClassName)}>{caption}</span>}
        </p>
      )}
    </div>
  );
}
