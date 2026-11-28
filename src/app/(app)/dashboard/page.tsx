import { redirect } from 'next/navigation';

// /dashboard was the home screen until the sections were grouped; it is now
// Today. The route stays so that every bookmark, every `revalidatePath`
// and the installed web app's old start_url keep working.
export default function DashboardPage() {
  redirect('/today');
}
