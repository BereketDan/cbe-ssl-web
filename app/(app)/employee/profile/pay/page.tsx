import { PayView } from '@/components/employee/pay-view';
import { prototypeProfile } from '@/components/employee/profile-tabs';

export default function EmployeePayPage() {
  return <PayView profile={prototypeProfile} />;
}
