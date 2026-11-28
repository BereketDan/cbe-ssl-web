/* Shown while a module opens: a skeleton of the page header, tabs and a
   table, so the screen doesn't jump. */
const bar = 'animate-pulse rounded-lg bg-bg-weak-50';

export default function AppLoading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col">
      <div className="flex min-h-[88px] items-center gap-3 px-4 py-5 sm:px-8">
        <div className={`${bar} size-12 rounded-full`} />
        <div className="flex flex-1 flex-col gap-2">
          <div className={`${bar} h-5 w-40`} />
          <div className={`${bar} h-4 w-72 max-w-full`} />
        </div>
        <div className={`${bar} hidden h-10 w-32 sm:block`} />
      </div>
      <div className="px-4 sm:px-8">
        <div className="flex h-12 items-center gap-6 border-y border-stroke-soft-200">
          {[64, 88, 72, 96].map((w) => (
            <div key={w} className={`${bar} h-4`} style={{ width: w }} />
          ))}
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`${bar} h-20 rounded-2xl`} style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={`${bar} h-11`} style={{ animationDelay: `${i * 60}ms` }} />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
