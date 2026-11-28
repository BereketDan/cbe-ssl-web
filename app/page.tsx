import { redirect } from 'next/navigation';

/* signed in → Overview; the middleware sends everyone else to /login */
export default function Home() {
  redirect('/overview');
}
