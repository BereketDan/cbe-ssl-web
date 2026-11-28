import { RiApps2Line, RiCalendarLine, RiNotification3Line, RiSearch2Line } from '@remixicon/react';
import { PageHeader, TopbarButton } from '@/components/layout/page-header';
import { AttendanceChart } from '@/components/overview/attendance-chart';
import { RecentActivities } from '@/components/overview/recent-activities';
import { StatStrip } from '@/components/overview/stat-strip';
import { DepartmentDistribution, EmploymentTypes, LeaveStatistics } from '@/components/overview/workforce-cards';
import { Select } from '@/components/ui/select';

/* Overview / Workforce Dashboard. Nothing has a fixed width: the main column
   takes all the space the feed leaves, and the feed is about a quarter of
   the content (300–440px), so the page fills the screen at any size. The
   feed sits beside the main column from 1280px, below it otherwise; the
   cards under the chart go two-up from 768px. Sections fade up in turn. */
const rise = 'animate-[rise_450ms_ease-out_both]';

export default function OverviewPage() {
  return (
    <>
      <PageHeader
        icon={<RiApps2Line />}
        title="Overview"
        description="Overview of workforce statistics and HR metrics. 🗓️"
        actions={
          <>
            <TopbarButton label="Search">
              <RiSearch2Line />
            </TopbarButton>
            <TopbarButton label="Notifications">
              <RiNotification3Line />
            </TopbarButton>
            <Select
              icon={<RiCalendarLine />}
              options={['Last month', 'This month', 'Last 7 days', 'This year']}
              aria-label="Date range"
              className="w-[152px]"
            />
          </>
        }
      />

      <div className="flex flex-col gap-10 px-4 pb-8 sm:px-8 xl:flex-row xl:gap-12">
        <div className="min-w-0 flex-1">
          <StatStrip />
          <div className={`mt-6 ${rise}`} style={{ animationDelay: '120ms' }}>
            <AttendanceChart />
          </div>
          <hr className="mt-8 border-stroke-soft-200" />
          <div className="mt-8 grid grid-cols-1 gap-x-16 gap-y-10 md:grid-cols-2">
            <div className={`min-w-0 ${rise}`} style={{ animationDelay: '200ms' }}>
              <DepartmentDistribution />
              <hr className="my-8 border-stroke-soft-200" />
              <EmploymentTypes />
            </div>
            <div className={`min-w-0 ${rise}`} style={{ animationDelay: '260ms' }}>
              <LeaveStatistics />
            </div>
          </div>
        </div>
        <RecentActivities
          className={`min-w-0 xl:mt-6 xl:w-[26%] xl:min-w-[300px] xl:max-w-[440px] xl:shrink-0 ${rise}`}
          style={{ animationDelay: '320ms' }}
        />
      </div>
    </>
  );
}
