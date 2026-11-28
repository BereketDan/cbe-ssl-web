import type { ComponentType } from 'react';
import {
  RiAccountCircleLine,
  RiBriefcaseLine,
  RiBuilding2Line,
  RiCalendarLine,
  RiErrorWarningLine,
  RiFileList3Line,
  RiHistoryLine,
  RiMailLine,
  RiPhoneLine,
  RiUserStarLine,
} from '@remixicon/react';
import { DetailSection } from '@/components/employee/detail-section';
import { ProfileStats } from '@/components/employee/profile-stats';
import { formatDate, getProfile, type Profile } from '@/lib/data/employees';

/* The prototype opens every profile on Fiker Besufikad, the one the file designs in full */
export const prototypeProfile = getProfile('EMP-001') as Profile;

/* Employee / Fiker Besufikad Profile / Summary: figures, a short summary
   and six facts in two columns, 21px apart, each with a 40px Key Icon. */
function Fact({ icon: Icon, label, value }: { icon: ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200">
        <Icon aria-hidden className="size-5 text-text-sub-600" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <dt className="text-subheading-xs uppercase text-text-soft-400">{label}</dt>
        <dd className="truncate text-paragraph-sm text-text-strong-950" title={value}>
          {value}
        </dd>
      </div>
    </div>
  );
}

export function SummaryTab({ profile }: { profile: Profile }) {
  const d = profile.details;
  return (
    <>
      <ProfileStats profile={profile} />

      <h2 className="mt-7 text-label-sm font-bold text-text-strong-950">Employee summary</h2>
      <p className="mt-2 text-paragraph-sm text-text-sub-600">{profile.summary}</p>

      <dl className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-[21px] gap-y-[23px]">
        <Fact icon={RiBuilding2Line} label="Department / branch" value={d.departmentBranch} />
        <Fact icon={RiBriefcaseLine} label="Position & grade" value={d.positionGrade} />
        <Fact icon={RiUserStarLine} label="Reports to" value={d.reportsTo} />
        <Fact icon={RiCalendarLine} label="Joined" value={d.joined} />
        <Fact icon={RiPhoneLine} label="Phone" value={d.phone} />
        <Fact icon={RiMailLine} label="Email Address" value={d.email} />
      </dl>
      <hr className="mt-32 border-stroke-soft-200" />
    </>
  );
}

/* Employee / Fiker Besufikad Profile / Personal and Contact Details. The
   file repeats one placeholder pair ("Department / branch") in every row
   and lists Contact Details three times; this fills the rows with the
   profile's own fields and keeps one Contact Details section. */
export function DetailsTab({ profile }: { profile: Profile }) {
  const { employee: e, details: d } = profile;
  return (
    <div className="mt-5 flex flex-col gap-2">
      <DetailSection
        title="Personal Information"
        defaultOpen
        items={[
          { label: 'Full name', value: e.name },
          { label: 'Staff ID', value: e.id },
          { label: 'Department / branch', value: d.departmentBranch },
          { label: 'Position & grade', value: d.positionGrade },
          { label: 'Employment type', value: e.type },
          { label: 'Joined', value: formatDate(e.joined) },
          { label: 'Reports to', value: d.reportsTo },
          { label: 'Status', value: e.status },
        ]}
      />
      <DetailSection
        title="Contact Details"
        items={[
          { label: 'Email Address', value: d.email },
          { label: 'Phone', value: d.phone },
        ]}
      />
      <DetailSection title="Education Background" items={profile.education} empty="No education records yet." />
    </div>
  );
}

/* Employee / Fiker Besufikad Activity / Timeline: 20px icons on a grey
   line, 20px between entries. */
const ICONS: Record<Profile['activity'][number]['icon'], typeof RiMailLine> = {
  mail: RiMailLine,
  file: RiFileList3Line,
  account: RiAccountCircleLine,
  warning: RiErrorWarningLine,
  history: RiHistoryLine,
};

export function ActivityTab({ profile }: { profile: Profile }) {
  return (
    <section aria-labelledby="activity-title" className="mt-[30px]">
      <h2 id="activity-title" className="text-label-sm text-text-strong-950">
        Activity timeline
      </h2>
      {profile.activity.length === 0 ? (
        <p className="mt-6 text-paragraph-sm text-text-soft-400">No activity recorded yet.</p>
      ) : (
        <div className="relative mt-6">
          <span aria-hidden className="absolute bottom-0 left-2.5 top-0 w-px bg-stroke-soft-200" />
          <ol className="relative flex flex-col gap-5">
            {profile.activity.map((a, i) => {
              const Icon = ICONS[a.icon];
              return (
                <li key={i} className="flex animate-[rise_400ms_ease-out_both] gap-3" style={{ animationDelay: `${i * 50}ms` }}>
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-bg-white-0">
                    <Icon aria-hidden className="size-5 text-text-sub-600" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-paragraph-sm text-text-sub-600">{a.text}</p>
                    <time className="text-paragraph-sm text-text-soft-400">{a.at}</time>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
