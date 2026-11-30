import Link from 'next/link';

export function EmployeeReadUnavailable({ status, href, label }: { status: number; href: string; label: string }) {
  const denied = status === 403;
  return (
    <section className="px-4 py-5 sm:px-8">
      <h2 className="text-label-lg">{denied ? `${label} access required` : `${label} is unavailable`}</h2>
      <p className="mt-2 text-paragraph-sm text-text-sub-600">
        {denied ? 'Ask your administrator for access.' : 'Your records could not be loaded.'}
      </p>
      <Link className="mt-3 inline-block text-label-sm text-primary-base underline" href={denied ? '/employee' : href}>
        {denied ? 'Back to employee directory' : 'Try again'}
      </Link>
    </section>
  );
}
