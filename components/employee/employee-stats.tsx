import { StatStrip, trendCaption } from '@/components/overview/stat-strip';
import { employeeStats } from '@/lib/data/employees';

/* The Top Statistic row on Directory, Departments and Organization */
const items = employeeStats.map((s) => ({
  label: s.label,
  value: s.value,
  caption: trendCaption(s.delta, s.comparison, s.trend),
}));

export function EmployeeStats() {
  return <StatStrip items={items} />;
}
