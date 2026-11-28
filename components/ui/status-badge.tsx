import { RiAlertFill, RiCheckboxCircleFill, RiCloseCircleFill, RiErrorWarningFill, RiForbidFill, RiTimeFill } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* Align UI Status Badge [1.1], Stroke: 24px, white with a soft ring,
   a 16px state icon and grey label. StatusBadge takes any of the labels
   below; unknown labels get the neutral icon. */
const TONES = {
  success: { Icon: RiCheckboxCircleFill, tone: 'text-state-success' },
  pending: { Icon: RiAlertFill, tone: 'text-state-warning' },
  waiting: { Icon: RiTimeFill, tone: 'text-state-away' },
  error: { Icon: RiCloseCircleFill, tone: 'text-state-error' },
  critical: { Icon: RiErrorWarningFill, tone: 'text-state-error' },
  neutral: { Icon: RiForbidFill, tone: 'text-text-soft-400' },
} as const;

const LABEL_TONE: Record<string, keyof typeof TONES> = {
  Active: 'success',
  Approved: 'success',
  Pending: 'pending',
  'Pending manager': 'pending',
  'Pending HR': 'waiting',
  Rejected: 'error',
  Inactive: 'neutral',
  Cancelled: 'neutral',
  Completed: 'success',
  Paused: 'waiting',
  Failed: 'error',
  Running: 'pending',
  /* Payroll */
  Draft: 'neutral',
  'In review': 'pending',
  Verified: 'success',
  'Approval required': 'pending',
  Ready: 'waiting',
  Generated: 'success',
  Published: 'success',
  'Not initiated': 'neutral',
  'Bank file generated': 'waiting',
  Paid: 'success',
  'Awaiting import': 'waiting',
  Imported: 'success',
  Superseded: 'neutral',
  'Not confirmed': 'pending',
  Confirmed: 'success',
  Closed: 'neutral',
  /* Notifications priority */
  Normal: 'success',
  High: 'pending',
  Critical: 'critical',
  /* Support */
  Open: 'waiting',
  'In progress': 'pending',
  'Awaiting you': 'pending',
  Resolved: 'success',
  Operational: 'success',
  Degraded: 'pending',
  Maintenance: 'waiting',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const { Icon, tone } = TONES[LABEL_TONE[status] ?? 'neutral'];
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-bg-white-0 py-1 pl-1 pr-2 text-label-xs text-text-sub-600 ring-1 ring-inset ring-stroke-soft-200',
        className,
      )}
    >
      <Icon aria-hidden className={cn('size-4', tone)} />
      {status}
    </span>
  );
}
