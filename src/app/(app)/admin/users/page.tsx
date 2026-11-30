import { redirect } from 'next/navigation';

// The user list moved to People → Office.
//
// "Office means the company's staff, and they are the CRM's login accounts —
// all of them have access to the CRM to some degree." A list of the four of us
// is a list of people, so it belongs with the other people and not in a
// settings screen beside Products and VAT. Only the *list* moved: the forms
// that create an account, change a role and turn one off are still here, at
// /admin/users/new and /admin/users/<id>/edit, because they are the one place
// that knows how to hash a password and what a role may do — and rebuilding
// that in People would have been two sets of rules for one thing.
export default function UsersRedirect() {
  redirect('/office');
}
