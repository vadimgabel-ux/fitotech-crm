import { redirect } from 'next/navigation';

// The old admin-only cartridges page was merged into /cartridges (the unified
// hub with tabs for Active / Inventory / Completed / Produce). Keep this URL
// alive as a redirect — bookmarks and the produce-batch redirect from the
// server action both still land somewhere sensible.
export const dynamic = 'force-dynamic';

export default function AdminCartridgesRedirect() {
  redirect('/cartridges?view=inventory');
}
