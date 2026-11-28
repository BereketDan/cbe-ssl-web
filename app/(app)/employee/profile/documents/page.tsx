import { DocumentList } from '@/components/employee/document-list';
import { prototypeProfile } from '@/components/employee/profile-tabs';

export default function EmployeeDocumentsPage() {
  return <DocumentList documents={prototypeProfile.documents} />;
}
