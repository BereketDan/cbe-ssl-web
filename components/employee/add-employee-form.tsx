'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { RiAddLine, RiArrowLeftSLine, RiArrowRightSLine, RiAttachment2, RiCheckLine, RiCheckboxCircleFill, RiCloseLine, RiDeleteBinLine, RiUser6Line } from '@remixicon/react';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Button, buttonClass } from '@/components/ui/button';
import { FieldSelect } from '@/components/ui/field-select';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';

/* Employee / Add Employee. Step 1 (Personal Information) is as the file
   draws it: step rail 268px wide, 26px from the sidebar, two fields per
   row. The file only designs step 1 and repeats "Transfer Summary" for
   the rest, so steps 2–7 are built to match it: employment, contact,
   dependents, bank & payroll, documents, then a review. Each step checks
   its own fields before you can continue. Saving sends the record for HR
   approval (maker / checker); nothing is stored in the demo. */
const STEPS = ['Personal Information', 'Employment Information', 'Contact Details', 'Dependents', 'Bank & Payroll', 'Documents', 'Review & Submit'];

/* Subsidiaries and branches named in the file. Add the rest from your API. */
const SUBSIDIARIES: Record<string, string[]> = {
  'CBE South Sudan': ['Juba Head Office'],
};
const DEPARTMENTS = ['Operations', 'Finance', 'Human Resources', 'IT', 'Risk & Compliance', 'Retail Banking', 'Treasury'];
const EMPLOYMENT_TYPES = ['Permanent', 'Contract', 'Probation', 'Secondment'];
const GRADES = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'];
const RELATIONS = ['Spouse', 'Child', 'Parent', 'Sibling', 'Other'];
const DOC_KINDS = ['Employment contract', 'National ID', 'Passport', 'Academic certificate', 'Guarantor form'];
const FILE_TYPES: Record<string, string[]> = { 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] };
const MAX_FILE_MB = 10;

type Dependent = { id: number; name: string; relation: string; dateOfBirth: string };
type Doc = { kind: string; name: string; size: number };

type Values = {
  subsidiary: string;
  branch: string;
  staffId: string;
  firstName: string;
  title: string;
  middleName: string;
  surname: string;
  otherName: string;
  dateOfBirth: string;
  countyOfOrigin: string;
  placeOfBirth: string;
  ethnicGroup: string;
  nationalId: string;
  sex: string;
  stateOfOrigin: string;
  passport: string;
  /* step 2 */
  department: string;
  jobTitle: string;
  employmentType: string;
  grade: string;
  startDate: string;
  contractEnd: string;
  lineManager: string;
  /* step 3 */
  workEmail: string;
  phone: string;
  address: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  /* step 5 */
  bankAccount: string;
  bankAccountConfirm: string;
  basicSalary: string;
  taxId: string;
  nsifNumber: string;
};

const EMPTY: Values = {
  subsidiary: '', branch: '', staffId: '', firstName: '', title: '', middleName: '', surname: '', otherName: '', dateOfBirth: '',
  countyOfOrigin: '', placeOfBirth: '', ethnicGroup: '', nationalId: '', sex: '', stateOfOrigin: '', passport: '',
  department: '', jobTitle: '', employmentType: '', grade: '', startDate: '', contractEnd: '', lineManager: '',
  workEmail: '', phone: '', address: '', emergencyName: '', emergencyRelation: '', emergencyPhone: '',
  bankAccount: '', bankAccountConfirm: '', basicSalary: '', taxId: '', nsifNumber: '',
};

type Errors = Partial<Record<keyof Values | 'dependents' | 'documents', string>>;

const today = () => new Date().toISOString().slice(0, 10);
const yearsSince = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  return now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
};
const PHONE = /^\+?\d[\d\s-]{7,15}$/;

/* the checks for each step; returns the fields that need fixing */
function validate(step: number, v: Values, deps: Dependent[], docs: Doc[]): Errors {
  const e: Errors = {};
  const need = (k: keyof Values, msg = 'Required') => {
    if (!v[k].trim()) e[k] = msg;
  };
  if (step === 0) {
    need('subsidiary');
    need('branch');
    need('firstName');
    need('surname');
    need('sex');
    if (!v.staffId.trim()) e.staffId = 'Required';
    else if (!/^EMP-\d{3,6}$/i.test(v.staffId.trim())) e.staffId = 'Use the format EMP-015';
    if (v.dateOfBirth) {
      if (v.dateOfBirth > today()) e.dateOfBirth = 'Can’t be in the future';
      else if (yearsSince(v.dateOfBirth) < 18) e.dateOfBirth = 'Employees must be 18 or older';
      else if (yearsSince(v.dateOfBirth) > 75) e.dateOfBirth = 'Check the year';
    }
    if (v.nationalId && !/^[A-Z0-9-]{5,20}$/i.test(v.nationalId.trim())) e.nationalId = '5–20 letters or digits';
    if (v.passport && !/^[A-Z0-9]{6,12}$/i.test(v.passport.trim())) e.passport = '6–12 letters or digits';
  }
  if (step === 1) {
    need('department');
    need('jobTitle');
    need('employmentType');
    need('grade');
    need('startDate');
    if (v.employmentType === 'Contract') {
      if (!v.contractEnd) e.contractEnd = 'Required for contracts';
      else if (v.startDate && v.contractEnd <= v.startDate) e.contractEnd = 'Must be after the start date';
    }
  }
  if (step === 2) {
    if (!v.workEmail.trim()) e.workEmail = 'Required';
    else if (!/^[^\s@]+@cbe\.com\.et$/i.test(v.workEmail.trim())) e.workEmail = 'Use a @cbe.com.et address';
    if (!v.phone.trim()) e.phone = 'Required';
    else if (!PHONE.test(v.phone.trim())) e.phone = 'e.g. +211 912 345 678';
    need('emergencyName');
    need('emergencyRelation');
    if (!v.emergencyPhone.trim()) e.emergencyPhone = 'Required';
    else if (!PHONE.test(v.emergencyPhone.trim())) e.emergencyPhone = 'e.g. +211 912 345 678';
    else if (v.emergencyPhone.replace(/\D/g, '') === v.phone.replace(/\D/g, '')) e.emergencyPhone = 'Use someone else’s number';
  }
  if (step === 3) {
    if (deps.some((d) => !d.name.trim() || !d.relation)) e.dependents = 'Give every dependent a name and relationship, or remove the row.';
    else if (deps.some((d) => d.dateOfBirth && d.dateOfBirth > today())) e.dependents = 'A date of birth is in the future.';
  }
  if (step === 4) {
    const acct = v.bankAccount.replace(/\s/g, '');
    if (!acct) e.bankAccount = 'Required';
    else if (!/^\d{10,16}$/.test(acct)) e.bankAccount = '10–16 digit CBE account number';
    if (acct && v.bankAccountConfirm.replace(/\s/g, '') !== acct) e.bankAccountConfirm = 'The account numbers don’t match';
    const salary = Number(v.basicSalary.replace(/,/g, ''));
    if (!v.basicSalary.trim()) e.basicSalary = 'Required';
    else if (!Number.isFinite(salary) || salary <= 0) e.basicSalary = 'Enter an amount in SSP';
    else if (salary > 50_000_000) e.basicSalary = 'Check the amount';
  }
  if (step === 5) {
    if (!docs.some((d) => d.kind === 'Employment contract')) e.documents = 'Attach the signed employment contract.';
  }
  return e;
}

const mask = (acct: string) => {
  const d = acct.replace(/\D/g, '');
  return d ? `•••• ${d.slice(-4)}` : '—';
};

function StepItem({ index, label, state, onClick }: { index: number; label: string; state: 'done' | 'active' | 'todo'; onClick?: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        aria-current={state === 'active' ? 'step' : undefined}
        className={cn(
          'flex h-9 w-full items-center gap-2.5 rounded-10 p-2 text-left text-paragraph-sm outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
          state === 'done' && 'bg-bg-weak-50 text-text-sub-600 hover:text-text-strong-950',
          state === 'active' && 'bg-bg-white-0 text-text-strong-950 shadow-regular-sm',
          state === 'todo' && 'bg-bg-white-0 text-text-sub-600',
        )}
      >
        {state === 'done' ? (
          <span className="flex size-5 shrink-0 animate-[menu-in_200ms_ease-out] items-center justify-center rounded-full bg-state-success text-text-white-0">
            <RiCheckLine aria-hidden className="size-3.5" />
            <span className="sr-only">Completed:</span>
          </span>
        ) : (
          <span
            className={cn(
              'flex size-5 shrink-0 items-center justify-center rounded-full text-label-xs',
              state === 'active' ? 'bg-primary-base text-text-white-0' : 'bg-bg-white-0 text-text-sub-600 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200',
            )}
          >
            {index + 1}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {state === 'active' && <RiArrowRightSLine aria-hidden className="size-5 shrink-0 text-text-sub-600" />}
      </button>
    </li>
  );
}

function StepHeading({ letter, title, description }: { letter: string; title: string; description: string }) {
  return (
    <>
      <div className="mt-9 flex flex-col gap-1">
        <h2 className="text-label-md text-text-strong-950">
          {letter}. {title}
        </h2>
        <p className="text-paragraph-sm text-text-sub-600">{description}</p>
      </div>
      <hr className="mt-4 border-stroke-soft-200" />
    </>
  );
}

const Grid = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('mt-[22px] grid grid-cols-1 gap-x-[29px] gap-y-3 md:grid-cols-2', className)}>{children}</div>
);

export function AddEmployeeForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [dependents, setDependents] = useState<Dependent[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [docKind, setDocKind] = useState(DOC_KINDS[0]);
  const [fileError, setFileError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null);

  const set = (key: keyof Values) => (e: { target: { value: string } }) => {
    setErrors((x) => ({ ...x, [key]: undefined }));
    setValues((v) => {
      const next = { ...v, [key]: e.target.value };
      if (key === 'subsidiary') next.branch = '';
      return next;
    });
  };

  /* shorthand for the common field props */
  const f = (key: keyof Values) => ({ id: `field-${key}`, value: values[key], onChange: set(key), invalid: !!errors[key], hint: errors[key] });

  const branches = SUBSIDIARIES[values.subsidiary] ?? [];
  const last = step === STEPS.length - 1;

  function goTo(target: number) {
    setErrors({});
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (last) {
      /* every step is checked again before it goes */
      for (let s = 0; s < STEPS.length - 1; s++) {
        const bad = validate(s, values, dependents, docs);
        if (Object.keys(bad).length) {
          goTo(s);
          setErrors(bad);
          return;
        }
      }
      if (!confirmed) return setErrors({ documents: 'Confirm the details are correct.' });
      setSubmitted(values.staffId.trim().toUpperCase());
      return;
    }
    const bad = validate(step, values, dependents, docs);
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) {
      document.getElementById(`field-${first}`)?.focus();
      return;
    }
    setDone((d) => new Set(d).add(step));
    goTo(step + 1);
  }

  function back() {
    if (step === 0) router.push('/employee');
    else goTo(step - 1);
  }

  function reset() {
    setValues(EMPTY);
    setDependents([]);
    setDocs([]);
    setErrors({});
    setDone(new Set());
    setConfirmed(false);
    goTo(0);
  }

  function addFile(file: File | undefined) {
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!FILE_TYPES[file.type]?.includes(ext)) return setFileError('Use a PDF, PNG or JPEG file.');
    if (file.size === 0) return setFileError('That file is empty.');
    if (file.size > MAX_FILE_MB * 1024 * 1024) return setFileError(`That file is over ${MAX_FILE_MB} MB.`);
    setFileError('');
    setErrors((x) => ({ ...x, documents: undefined }));
    setDocs((list) => [...list.filter((d) => d.kind !== docKind), { kind: docKind, name: file.name, size: file.size }]);
  }

  if (submitted) {
    return (
      <div className="flex flex-1 animate-[rise_300ms_ease-out_both] flex-col items-center justify-center px-6 py-16 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-state-success/10">
          <RiCheckboxCircleFill className="size-9 text-state-success" />
        </span>
        <h2 className="mt-5 text-title-h5 text-text-strong-950">Sent for HR approval</h2>
        <p className="mt-2 max-w-[460px] text-paragraph-md text-text-sub-600">
          {values.firstName} {values.surname} ({submitted}) is waiting for a second person in HR to check and approve the record. They’ll appear in the directory once approved.
        </p>
        <p className="mt-2 text-paragraph-xs text-text-soft-400">Demo: nothing was saved or sent.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/employee" className={buttonClass()}>
            Back to directory
          </Link>
          <Button
            variant="neutral-stroke"
            onClick={() => {
              setSubmitted(null);
              reset();
            }}
          >
            <RiAddLine />
            Add another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 px-4 pb-10 pt-6 sm:px-8 lg:flex-row lg:gap-[63px] lg:pl-[26px]">
      <aside className="w-full shrink-0 lg:w-[268px]">
        <div className="flex flex-col gap-3 rounded-2xl bg-bg-white-0 px-4 pb-4 pt-5 ring-1 ring-inset ring-stroke-soft-200 lg:sticky lg:top-6">
          <p className="text-subheading-xs uppercase text-text-soft-400">Add employee</p>
          <ol className="flex flex-col gap-2">
            {STEPS.map((label, i) => (
              <StepItem
                key={label}
                index={i}
                label={label}
                state={i === step ? 'active' : done.has(i) ? 'done' : 'todo'}
                onClick={done.has(i) || i === step || done.has(i - 1) ? () => goTo(i) : undefined}
              />
            ))}
          </ol>
          <div aria-hidden className="mt-1 h-1 overflow-hidden rounded-full bg-bg-weak-50">
            <div className="h-full rounded-full bg-primary-base transition-[width] duration-500 ease-out" style={{ width: `${(done.size / (STEPS.length - 1)) * 100}%` }} />
          </div>
        </div>
      </aside>

      <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-1 flex-col pt-2">
        <Breadcrumb items={[{ label: 'Employee', href: '/employee' }, { label: 'Add Employee' }]} className="-ml-2.5" />

        {Object.values(errors).some(Boolean) && step < STEPS.length - 1 && (
          <p role="alert" className="mt-4 animate-[rise_200ms_ease-out_both] text-paragraph-sm text-state-error">
            Fix the {Object.values(errors).filter(Boolean).length} highlighted field{Object.values(errors).filter(Boolean).length > 1 ? 's' : ''} to continue.
          </p>
        )}

        <div key={step} className="animate-[rise_300ms_ease-out_both]">
          {step === 0 && (
            <>
              <StepHeading letter="A" title="Personal Information" description="Complete the employee's personal identification information." />
              <Grid>
                <FieldSelect label="Subsidiary" required icon={<RiUser6Line />} placeholder="Select subsidiary" options={Object.keys(SUBSIDIARIES)} {...f('subsidiary')} />
                <FieldSelect
                  label="Branch"
                  required
                  icon={<RiUser6Line />}
                  placeholder={values.subsidiary ? 'Select branch' : 'Select subsidiary first'}
                  options={branches}
                  disabled={!values.subsidiary}
                  {...f('branch')}
                />
              </Grid>
              <hr className="mt-[22px] border-stroke-soft-200" />
              <Grid className="mt-[30px]">
                <div className="flex flex-col gap-3">
                  <Input
                    label="Staff ID / Employee Number"
                    required
                    leadingIcon={<RiUser6Line />}
                    placeholder={values.subsidiary ? 'e.g. EMP-015' : 'Select subsidiary first'}
                    disabled={!values.subsidiary}
                    maxLength={12}
                    {...f('staffId')}
                  />
                  <Input label="First Name" required leadingIcon={<RiUser6Line />} placeholder="First name" autoComplete="off" maxLength={60} {...f('firstName')} />
                  <FieldSelect label="Title" icon={<RiUser6Line />} placeholder="Select title" options={['Mr', 'Mrs', 'Ms', 'Dr']} {...f('title')} />
                  <Input label="Middle Name" leadingIcon={<RiUser6Line />} placeholder="Middle name" autoComplete="off" maxLength={60} {...f('middleName')} />
                  <Input label="Surname / Last Name" required leadingIcon={<RiUser6Line />} placeholder="Surname" autoComplete="off" maxLength={60} {...f('surname')} />
                  <Input label="Other / Maiden Name" leadingIcon={<RiUser6Line />} placeholder="Other or maiden name" maxLength={60} {...f('otherName')} />
                  <Input label="Date of Birth" type="date" max={today()} leadingIcon={<RiUser6Line />} {...f('dateOfBirth')} />
                </div>
                <div className="flex flex-col gap-3">
                  <Input label="County of Origin" leadingIcon={<RiUser6Line />} placeholder="County of Origin" maxLength={60} {...f('countyOfOrigin')} />
                  <Input label="Place of Birth" leadingIcon={<RiUser6Line />} placeholder="Town / City / County" maxLength={80} {...f('placeOfBirth')} />
                  <Input
                    label="Ethnic Group"
                    leadingIcon={<RiUser6Line />}
                    placeholder="Ethnic group"
                    maxLength={60}
                    {...f('ethnicGroup')}
                    hint={errors.ethnicGroup ?? 'Optional. Sensitive: only collect it where the law requires.'}
                  />
                  <Input label="National ID Number" leadingIcon={<RiUser6Line />} placeholder="National ID Number" autoComplete="off" maxLength={20} {...f('nationalId')} />
                  <FieldSelect label="Sex / Gender" required icon={<RiUser6Line />} placeholder="Select sex" options={['Male', 'Female']} {...f('sex')} />
                  <Input label="State of Origin" leadingIcon={<RiUser6Line />} placeholder="State of origin" maxLength={60} {...f('stateOfOrigin')} />
                  <Input label="Passport Number" leadingIcon={<RiUser6Line />} placeholder="Passport Number" autoComplete="off" maxLength={12} {...f('passport')} />
                </div>
              </Grid>
            </>
          )}

          {step === 1 && (
            <>
              <StepHeading letter="B" title="Employment Information" description="Where they work, their role and when they start." />
              <Grid>
                <FieldSelect label="Department" required placeholder="Select department" options={DEPARTMENTS} {...f('department')} />
                <Input label="Job title" required placeholder="e.g. Teller" maxLength={80} {...f('jobTitle')} />
                <FieldSelect label="Employment type" required placeholder="Select type" options={EMPLOYMENT_TYPES} {...f('employmentType')} />
                <FieldSelect label="Grade" required placeholder="Select grade" options={GRADES} {...f('grade')} />
                <Input label="Start date" required type="date" {...f('startDate')} />
                {values.employmentType === 'Contract' ? (
                  <Input label="Contract end date" required type="date" min={values.startDate || undefined} {...f('contractEnd')} />
                ) : (
                  <Input label="Line manager" placeholder="Name or staff ID" maxLength={80} {...f('lineManager')} />
                )}
                {values.employmentType === 'Contract' && <Input label="Line manager" placeholder="Name or staff ID" maxLength={80} {...f('lineManager')} />}
              </Grid>
            </>
          )}

          {step === 2 && (
            <>
              <StepHeading letter="C" title="Contact Details" description="How to reach them, and who to call in an emergency." />
              <Grid>
                <Input label="Work email" required type="email" placeholder="name@cbe.com.et" maxLength={120} autoComplete="off" {...f('workEmail')} />
                <Input label="Mobile phone" required type="tel" placeholder="+211 912 345 678" maxLength={20} autoComplete="off" {...f('phone')} />
              </Grid>
              <div className="mt-3">
                <Input label="Home address" placeholder="Street, area, town" maxLength={160} {...f('address')} />
              </div>
              <p className="mt-8 text-label-sm text-text-strong-950">Emergency contact</p>
              <Grid className="mt-3">
                <Input label="Full name" required placeholder="Full name" maxLength={80} {...f('emergencyName')} />
                <FieldSelect label="Relationship" required placeholder="Select relationship" options={RELATIONS} {...f('emergencyRelation')} />
                <Input label="Phone" required type="tel" placeholder="+211 912 345 678" maxLength={20} {...f('emergencyPhone')} />
              </Grid>
            </>
          )}

          {step === 3 && (
            <>
              <StepHeading letter="D" title="Dependents" description="Spouse, children or others covered by benefits. Optional; skip if none." />
              {dependents.length === 0 ? (
                <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-dashed border-stroke-sub-300 px-6 py-10 text-center">
                  <p className="text-paragraph-sm text-text-sub-600">No dependents added.</p>
                  <Button variant="neutral-stroke" size="sm" onClick={() => setDependents([{ id: Date.now(), name: '', relation: '', dateOfBirth: '' }])}>
                    <RiAddLine />
                    Add dependent
                  </Button>
                </div>
              ) : (
                <div className="mt-6 flex flex-col gap-3">
                  {dependents.map((d, i) => (
                    <div key={d.id} className="grid animate-[rise_250ms_ease-out_both] grid-cols-1 items-end gap-3 rounded-xl p-4 ring-1 ring-inset ring-stroke-soft-200 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                      <Input
                        label={`Dependent ${i + 1} name`}
                        value={d.name}
                        maxLength={80}
                        onChange={(e) => setDependents((l) => l.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x)))}
                      />
                      <FieldSelect
                        label="Relationship"
                        placeholder="Select"
                        options={RELATIONS}
                        value={d.relation}
                        onChange={(e) => setDependents((l) => l.map((x) => (x.id === d.id ? { ...x, relation: e.target.value } : x)))}
                      />
                      <Input
                        label="Date of birth"
                        type="date"
                        max={today()}
                        value={d.dateOfBirth}
                        onChange={(e) => setDependents((l) => l.map((x) => (x.id === d.id ? { ...x, dateOfBirth: e.target.value } : x)))}
                      />
                      <Button variant="neutral-ghost" iconOnly aria-label={`Remove dependent ${i + 1}`} onClick={() => setDependents((l) => l.filter((x) => x.id !== d.id))}>
                        <RiDeleteBinLine />
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="neutral-stroke"
                    size="sm"
                    className="self-start"
                    disabled={dependents.length >= 10}
                    onClick={() => setDependents((l) => [...l, { id: Date.now(), name: '', relation: '', dateOfBirth: '' }])}
                  >
                    <RiAddLine />
                    Add another
                  </Button>
                </div>
              )}
              {errors.dependents && <p className="mt-3 text-paragraph-xs text-state-error">{errors.dependents}</p>}
            </>
          )}

          {step === 4 && (
            <>
              <StepHeading letter="E" title="Bank & Payroll" description="Where salary is paid and the numbers payroll needs." />
              <Grid>
                <Input label="CBE account number" required inputMode="numeric" placeholder="0100 0000 0000" maxLength={20} autoComplete="off" {...f('bankAccount')} />
                <Input
                  label="Confirm account number"
                  required
                  inputMode="numeric"
                  placeholder="Type it again"
                  maxLength={20}
                  autoComplete="off"
                  onPaste={(e) => e.preventDefault()}
                  {...f('bankAccountConfirm')}
                  hint={errors.bankAccountConfirm ?? 'Typed again, not pasted, to catch mistakes.'}
                />
                <Input label="Basic salary (SSP / month)" required inputMode="decimal" placeholder="e.g. 450,000" maxLength={14} {...f('basicSalary')} />
                <Input label="Tax ID (TIN)" placeholder="Optional" maxLength={20} autoComplete="off" {...f('taxId')} />
                <Input label="NSIF number" placeholder="Optional" maxLength={20} autoComplete="off" {...f('nsifNumber')} />
              </Grid>
            </>
          )}

          {step === 5 && (
            <>
              <StepHeading letter="F" title="Documents" description="The signed contract is required; add the others you have. PDF, PNG or JPEG, up to 10 MB each." />
              <div className="mt-6 flex flex-wrap items-end gap-3">
                <FieldSelect label="Document" placeholder="Select document" options={DOC_KINDS} value={docKind} onChange={(e) => setDocKind(e.target.value)} className="min-w-[220px]" />
                <label className={cn(buttonClass({ variant: 'neutral-stroke' }), 'cursor-pointer focus-within:ring-2 focus-within:ring-primary-base/40')}>
                  <RiAttachment2 />
                  Choose file
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    className="sr-only"
                    onChange={(e) => {
                      addFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {fileError && <p className="mt-2 text-paragraph-xs text-state-error">{fileError}</p>}
              <ul className="mt-5 flex flex-col gap-2">
                {DOC_KINDS.map((k) => {
                  const d = docs.find((x) => x.kind === k);
                  return (
                    <li key={k} className="flex items-center gap-3 rounded-xl p-3 ring-1 ring-inset ring-stroke-soft-200">
                      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', d ? 'bg-state-success/10 text-state-success' : 'bg-bg-weak-50 text-text-soft-400')}>
                        {d ? <RiCheckLine className="size-4" /> : <RiAttachment2 className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-label-sm text-text-strong-950">
                          {k}
                          {k === 'Employment contract' && <span className="text-primary-base"> *</span>}
                        </span>
                        <span className="block truncate text-paragraph-xs text-text-sub-600">{d ? `${d.name} · ${(d.size / 1024 / 1024).toFixed(1)} MB` : 'Not attached'}</span>
                      </span>
                      {d && (
                        <button
                          type="button"
                          aria-label={`Remove ${k}`}
                          onClick={() => setDocs((l) => l.filter((x) => x.kind !== k))}
                          className="flex size-7 items-center justify-center rounded-md text-text-soft-400 transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950"
                        >
                          <RiCloseLine className="size-4" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {errors.documents && <p className="mt-3 text-paragraph-xs text-state-error">{errors.documents}</p>}
            </>
          )}

          {step === 6 && (
            <>
              <StepHeading letter="G" title="Review & Submit" description="Check everything, then send it to HR for approval. Edit takes you back to that step." />
              <div className="mt-6 flex flex-col gap-4">
                {[
                  { s: 0, rows: [['Name', [values.title, values.firstName, values.middleName, values.surname].filter(Boolean).join(' ')], ['Staff ID', values.staffId.toUpperCase()], ['Subsidiary / branch', `${values.subsidiary} · ${values.branch}`], ['Date of birth', values.dateOfBirth || '—'], ['Sex', values.sex], ['National ID', values.nationalId ? `•••• ${values.nationalId.slice(-3)}` : '—']] },
                  { s: 1, rows: [['Department', values.department], ['Job title', values.jobTitle], ['Type / grade', `${values.employmentType} · ${values.grade}`], ['Start date', values.startDate], ...(values.contractEnd ? [['Contract ends', values.contractEnd]] : []), ['Line manager', values.lineManager || '—']] },
                  { s: 2, rows: [['Work email', values.workEmail], ['Mobile', values.phone], ['Emergency contact', `${values.emergencyName} (${values.emergencyRelation}) · ${values.emergencyPhone}`]] },
                  { s: 3, rows: [['Dependents', dependents.length ? dependents.map((d) => `${d.name} (${d.relation})`).join(', ') : 'None']] },
                  { s: 4, rows: [['Bank account', mask(values.bankAccount)], ['Basic salary', values.basicSalary ? `SSP ${values.basicSalary}` : '—'], ['TIN / NSIF', `${values.taxId || '—'} / ${values.nsifNumber || '—'}`]] },
                  { s: 5, rows: [['Documents', docs.length ? docs.map((d) => d.kind).join(', ') : 'None']] },
                ].map(({ s, rows }) => (
                  <section key={s} className="rounded-2xl ring-1 ring-inset ring-stroke-soft-200">
                    <div className="flex items-center justify-between border-b border-stroke-soft-200 px-4 py-3">
                      <h3 className="text-label-sm text-text-strong-950">{STEPS[s]}</h3>
                      <button type="button" onClick={() => goTo(s)} className="rounded text-label-sm text-primary-base outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40">
                        Edit
                      </button>
                    </div>
                    <dl className="grid gap-x-6 gap-y-2 px-4 py-3 text-paragraph-sm sm:grid-cols-2">
                      {rows.map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-3 sm:block">
                          <dt className="text-paragraph-xs text-text-sub-600">{k}</dt>
                          <dd className="text-right text-text-strong-950 sm:text-left">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
                <label className="flex items-start gap-2 text-paragraph-sm text-text-strong-950">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => {
                      setConfirmed(e.target.checked);
                      setErrors({});
                    }}
                    className="mt-0.5 size-4 accent-[#9F338E]"
                  />
                  I’ve checked these details against the employee’s documents.
                </label>
                {errors.documents && <p className="text-paragraph-xs text-state-error">{errors.documents}</p>}
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex items-center gap-3 pt-2">
          <Button variant="neutral-stroke" onClick={reset}>
            Reset
          </Button>
          <Button variant="neutral-stroke" onClick={back} className="ml-auto">
            <RiArrowLeftSLine />
            Back
          </Button>
          <Button type="submit">
            {last ? 'Send for approval' : step === 3 && dependents.length === 0 ? 'Skip' : 'Continue'}
            <RiArrowRightSLine />
          </Button>
        </div>
      </form>
    </div>
  );
}
