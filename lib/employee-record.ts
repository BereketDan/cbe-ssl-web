export function isEmployeeRecordId(value: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export type EmployeeName = {
  revision: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
};

export type EmployeeRecord = {
  id: string;
  staffNumber: string;
  name: string;
  status: string;
  assignment: {
    department: string | null;
    position: string | null;
    grade: string | null;
    employmentType: string;
    startsOn: string;
    endsBefore: string | null;
    contractEndsOn: string | null;
  } | null;
};
