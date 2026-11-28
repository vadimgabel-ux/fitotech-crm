# Fitotech CRM — UI guidelines

Status: standard, v1. Written 2026-11-28 from a read of the source at `src/`.
Scope: every screen under `src/app/(app)/`, plus `src/app/login`. Binding for the
Orders section and for Tasks, Contacts and Documents when they are migrated in.

## Who we are building for

Two or three people, every working day:

- **At a desk**, 1280–1600 px wide, keyboard and mouse, doing invoices, batches, stats.
- **On an iPhone**, 390 px wide, one hand, in a growing room or a van or at a stand.
  Wet or gloved fingers, bright daylight, sometimes a bad connection, often
  standing up with the other hand holding a crate.

Those are two different products sharing one data model. The desktop one may be
dense. The phone one may not be dense: it must be legible at arm's length, big
enough to hit without looking, and it must never lose a keystroke because the
network stalled.

Three borrowed principles, stated as they apply here:

- **Apple HIG — deference and touch.** The interface gets out of the way of the
  number the user came to read or write. 44×44 px is the floor for anything
  tappable, not a target to approach. Our `Button` at `size="md"` is `h-11`
  (44 px) for exactly this reason; anything smaller than that in a tappable role
  is a bug.
- **Linear and Stripe — calm hierarchy, keyboard flow.** One accent colour, one
  primary action per screen, everything else quiet. Weight and spacing carry
  hierarchy, not colour and size at once. Every action reachable by keyboard with
  a visible focus ring, and every table navigable without a mouse.
- **Tesla's instrument cluster — legibility at a glance under bad conditions.**
  The numbers that matter (weight, total, day count, pH) are large, tabular and
  high-contrast. Nothing load-bearing is rendered in a light grey at 10 px.
  If the user has to stop walking and squint, it has failed.

What we do not borrow: anyone's logo, type family, colour values, icon set or
illustration style. The palette below is ours.

---

# Part 1 — The standard

## 1. Type

Font families are already set in `tailwind.config.mjs`:
`font-sans` = Inter (everything), `font-display` = Space Grotesk (headings and
big numbers only).

Use exactly these seven steps. Anything else — `text-[10px]`, `text-[11px]`,
`text-[13px]` — is out.

| Token | Size | Use |
|---|---|---|
| `text-3xl font-display font-bold` | 30 px | Page title, desktop (`sm:` and up) |
| `text-2xl font-display font-bold` | 24 px | Page title on mobile; big stat values |
| `text-lg font-display font-semibold` | 18 px | Card heading, modal title |
| `text-base` | 16 px | Long-form body text, invoice totals |
| `text-[15px]` | 15 px | **Form control text and button labels.** Keep it: 15 px is the iOS-safe minimum that avoids Safari's focus zoom on inputs while staying compact. Already the value in `Input`, `Select` and `Button size="md"` |
| `text-sm` | 14 px | Default UI text: table cells, list rows, labels, subtitles |
| `text-xs` | 12 px | Metadata only: timestamps, "3 invoices", column captions. **Never** the only copy of a fact the user needs on a phone |

Rules:

- **12 px is the floor.** Anything that exists today at `text-[10px]` or
  `text-[11px]` gets promoted to `text-xs` or, if it carries meaning (a slot
  number, a channel, a language), to `text-sm`.
- **One display font per block.** `font-display` on the heading or the number,
  never on both the heading and its subtitle.
- **Line length**: readable prose gets `max-w-prose` (≈65ch). The app shell is
  `max-w-6xl` (1152 px), which is right for tables and wrong for paragraphs —
  so help text, explanatory blocks and notes bodies carry `max-w-prose`
  explicitly. Never a full-width 1152 px paragraph.
- **Line height**: `leading-relaxed` for prose, Tailwind default elsewhere,
  `leading-none` only for a number inside a tile.
- **Numbers**: every number that can be compared vertically gets
  `tabular-nums`. Money, weights, pH, PPM, day counts, quantities. This is
  already right in `dashboard`, `harvest` and `invoices` and must not regress.

## 2. Spacing and rhythm

Use the 4 px scale and only these values: `1, 2, 3, 4, 5, 6, 8, 10`
(4, 8, 12, 16, 20, 24, 32, 40 px). No arbitrary `p-[18px]`.

| Context | Value |
|---|---|
| Page padding | `p-4 sm:p-6` — set once in `src/app/(app)/layout.tsx`, never repeated in a page |
| Page container | `max-w-6xl mx-auto`; detail pages narrow to `max-w-3xl mx-auto`; single-form pages to `max-w-md mx-auto` |
| Card padding | `p-4 sm:p-6` — this is `CardBody`, use it instead of hand-rolling |
| Gap between page header and content | `mb-5` (20 px) — the `PageHeader` already owns it |
| Gap between sections on a page | `mb-6` (24 px) |
| Gap between fields in a form | `space-y-4` |
| Gap between a label and its control | `mb-1.5` — owned by `Label` |
| Gap inside a button row | `gap-2` |
| Grid gutters | `gap-3 sm:gap-4` |
| List row padding | `p-4 sm:p-5` (tappable rows), `px-4 py-2.5` (desktop table cells) |

Rhythm: title → 20 px → filters → 20 px → content. A page is a vertical stack of
cards separated by 24 px. Nothing nests more than two cards deep.

## 3. Colour

### Brand palette (already in `tailwind.config.mjs`)

`brand.50 … brand.900` — a green ramp, `brand-600 = #16a34a`.
Keep it. Add nothing.

Which step to use:

| Role | Token | Why |
|---|---|---|
| Primary action background | `bg-brand-700` (`#15803d`) | White on it is **5.0:1** — passes AA |
| Primary action hover | `bg-brand-800` | |
| Link / interactive text | `text-brand-700` | 5.0:1 on white |
| Selected tab, active nav | `text-brand-700` + `bg-brand-50` | |
| Tint / selected row | `bg-brand-50`, `bg-brand-50/60` | |
| Focus ring | `ring-brand-500` | Decorative, 3:1 against adjacent colour is enough |

**`brand-600` and `emerald-500` are not text or button-background colours.**
White on `brand-600` is 3.30:1 and white on `emerald-500` is 2.54:1 — both fail
AA for 15 px semibold text. `text-brand-600` on white is 3.30:1 and also fails.
They are fine as large decorative fills, borders and tints.

### Semantic colours for status

One pair per state, used everywhere, never re-invented per page:

| State | Classes | Contrast on its own background |
|---|---|---|
| Neutral / draft / archived | `bg-gray-100 text-gray-700` | 8.1:1 |
| Info / new / in stock | `bg-blue-50 text-blue-800` | 7.8:1 |
| Attention / sent / due | `bg-amber-50 text-amber-800` | 6.4:1 |
| Success / paid / in use | `bg-brand-50 text-brand-800` | 7.9:1 |
| Danger / cancelled / recalled | `bg-red-50 text-red-800` | 7.5:1 |
| Experiment / demo | `bg-violet-50 text-violet-800` | 7.6:1 |

Greys for text on white: `text-gray-900` (body), `text-gray-700` (secondary),
`text-gray-600` (tertiary), `text-gray-500` (metadata, 5.3:1 — the lightest
grey allowed for text). **`gray-400` (2.84:1), `neutral-400` (2.52:1) and
`gray-300` (1.60:1) are not text colours** — they are borders and dividers.
`placeholder:text-gray-500` for placeholders.

### Colour never carries meaning alone

Every state must be readable with the colour removed. That means a word, an
icon with a text label, or a number — in the same element as the colour.

- `StatusBadge` and `LeadStatusBadge` are correct: the status word is in the
  badge. Keep that.
- An inventory column tinted green with only a number in it is only acceptable
  because the column header says "In use". If the number moves out of a labelled
  column — into a card, a tile, a chip — it takes its label with it.
- A row tinted red must also carry a word or a `⚠` glyph plus text.
- Validation errors are never "the border turned red": they are a red border
  **and** a sentence.

### Contrast requirement

**WCAG 2.1 AA: 4.5:1 for text under 24 px (or under 18.66 px bold), 3:1 for
larger text, 3:1 for the visible boundary of a control or focus ring.** No
exceptions for "it's only metadata" — metadata read in daylight on a phone is
the hardest case we have, not the easiest.

Combinations present in the code today that **fail** and must not be reproduced:

| Combination | Ratio | Where it comes from |
|---|---|---|
| white on `emerald-500` | **2.54:1** | right half of the primary button gradient, `src/components/ui/Button.tsx:14` |
| white on `brand-600` | **3.30:1** | left half of the same gradient |
| `text-brand-600` on white | **3.30:1** | "Open →" links in the cartridges tables |
| `gradient-text` (`brand-600`→`emerald-500`) on white | **3.30 → 2.54:1** | `globals.css:20`, used for every accented page title — fails even the 3:1 large-text threshold at the emerald end |
| `text-gray-400` on white | **2.84:1** | ~76 occurrences of metadata |
| `text-neutral-400` on white | **2.52:1** | agenda metadata, "skip" and "delete" actions |
| `text-neutral-500` on `bg-neutral-100` | **4.35:1** | the `LOST` and `DRAFT` badges |
| `placeholder-gray-300` / `text-gray-300` | **1.60:1** | inline-edit placeholders, the "—" empty marker |
| white on `amber-500` | **2.14:1** | selected experimental module button in the harvest wizard |

When you need a tested replacement: `brand-700`, `gray-500`, `amber-700`,
`blue-800`, `red-700` on white all pass.

## 4. Touch

- **44×44 px minimum** for anything a finger activates. In Tailwind: `h-11`
  with at least `px-4`, or `min-h-11 min-w-11` for an icon button. `Button`
  `size="md"` (`h-11`) and `size="lg"` (`h-12`) qualify; `size="sm"` (`h-9`) is
  **desktop-only** and must not appear in a mobile-visible row.
- An icon button is `p-3` on a 20 px icon (44 px total), not `p-2` on a 20 px
  icon (36 px).
- A text-only action ("delete", "archive", "skip") is not a touch target. Give
  it a button box, or move it into an overflow menu, or put it behind the row's
  detail page.
- **Spacing between targets ≥ 8 px** (`gap-2`). Two 44 px buttons flush against
  each other are one 88 px mistake.
- **Thumb reach on 390×844.** The comfortable zone is the bottom ~55% of the
  screen. Therefore:
  - **Mobile**: the screen's single primary action sits at the bottom —
    full-width, `size="lg"`, inside `sticky bottom-0` with
    `pb-[max(1rem,env(safe-area-inset-bottom))]` when the content scrolls past
    it. Secondary actions go beside it or above the fold. Destructive actions
    never sit at the bottom edge where a mis-grab lands.
  - **Desktop**: the primary action sits top-right in `PageHeader actions`,
    which is where the eye already is after reading the title.
  - A `PageHeader` with more than **three** actions collapses to one primary
    button plus a "More" menu on mobile. Eight wrapped 44 px buttons above the
    content is not a header, it is a wall.
- Row targets: a whole list row is tappable (`block p-4`), with `active:bg-gray-50`
  for immediate touch feedback — no hover state required to discover it.
- **Nothing is hover-only.** If a control only appears, only gains a border, or
  only reveals its meaning on `:hover`, it does not exist on a phone. Inline
  editable fields show a border at rest. Tooltips (`title=`) are a desktop
  bonus, never the only place a fact lives.

## 5. Breakpoints and the list pattern

Tailwind defaults, used with intent:

| Breakpoint | Width | What changes |
|---|---|---|
| base | 320–639 | One column. Card lists. Bottom primary action. Hamburger nav |
| `sm:` | ≥640 | Two-column grids, roomier padding, side-by-side form fields |
| `md:` | ≥768 | **The desktop switch**: horizontal nav appears, data tables appear |
| `lg:` | ≥1024 | Two-column page layouts (dashboard) |

Design mobile-first: unprefixed classes are the phone, `md:` adds the desk.
Test every screen at **390 px** and at **1280 px**. No horizontal page scroll at
390 px, ever — a table that scrolls sideways inside its own container is
acceptable only for a reference table nobody edits.

### How a data table becomes usable on a phone

**Render the data twice.** One `<table>` for `md:` and up, one card list below
it. This is the pattern `harvest` and `measurements` already use correctly, and
it is the pattern every list in this app — including Orders, Tasks, Contacts and
Documents — must use.

Rules for the card half:

1. **One line that identifies the row**, bold, left.
2. **One number that matters**, `tabular-nums`, right, same line.
3. **One line of context**, `text-xs text-gray-500`, dot-separated, max three facts.
4. Anything else is on the detail page. A card is not a table squeezed narrow.
5. The whole card is a link or a button. 44 px minimum height; `p-4` gets you
   there.
6. Inline-editable fields get their own full-width row inside the card with a
   visible `Label` — they do not become a 30 px box wedged beside text.

```tsx
<Card className="overflow-hidden">
  {/* Desktop: table */}
  <div className="hidden md:block">
    <table className="w-full text-sm">
      <caption className="sr-only">Harvest records, newest first</caption>
      <thead className="bg-gray-50 text-left text-gray-600">
        <tr>
          <th scope="col" className="px-4 py-2 font-medium">Plant · Module</th>
          <th scope="col" className="px-4 py-2 font-medium">Shelf</th>
          <th scope="col" className="px-4 py-2 font-medium">Date</th>
          <th scope="col" className="px-4 py-2 font-medium text-right">Weight</th>
          <th scope="col" className="px-4 py-2 font-medium">By</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {rows.map((r) => (
          <tr key={r.id} className="hover:bg-gray-50 focus-within:bg-gray-50">
            <td className="px-4 py-2.5 font-medium text-gray-900">
              <Link href={`/harvest/${r.id}/edit`}
                    className="block rounded hover:text-brand-700
                               focus-visible:outline-none focus-visible:ring-2
                               focus-visible:ring-brand-500">
                {r.plantType.name} · {r.module.code}
              </Link>
            </td>
            <td className="px-4 py-2.5">Shelf {r.shelf.number}</td>
            <td className="px-4 py-2.5 whitespace-nowrap text-gray-700">{fmtDate(r.harvestedAt)}</td>
            <td className="px-4 py-2.5 text-right tabular-nums">{gramsToKg(r.weightGrams)}</td>
            <td className="px-4 py-2.5 text-gray-500">{r.user.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>

  {/* Mobile: cards */}
  <ul className="md:hidden divide-y divide-gray-100">
    {rows.map((r) => (
      <li key={r.id}>
        <Link href={`/harvest/${r.id}/edit`}
              className="block p-4 min-h-11 active:bg-gray-50
                         focus-visible:outline-none focus-visible:ring-2
                         focus-visible:ring-inset focus-visible:ring-brand-500">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-medium text-gray-900">
              {r.plantType.name} · {r.module.code}
            </span>
            <span className="shrink-0 font-medium tabular-nums">
              {gramsToKg(r.weightGrams)}
            </span>
          </div>
          <div className="mt-1 text-xs text-gray-500">
            Shelf {r.shelf.number} · {fmtDate(r.harvestedAt)} · {r.user.name}
          </div>
        </Link>
      </li>
    ))}
  </ul>
</Card>
```

Column budget for the table half: **six columns at `md:`, eight at `lg:`**. Past
that, fold the extras into the row's second line or the detail page. A `w-[26rem]`
column is not a column, it is a panel — put long free text in its own row below
the data (`<tr><td colSpan={n}>`) or on the detail page.

Lists are paginated or capped with a visible statement of the cap: a `take: 500`
with the subtitle "500 shown · 1 240 total" is honest; a silent `take: 500` is not.

## 6. Forms

- **Every control has a `<Label htmlFor>`.** No exceptions. A placeholder is not
  a label — it disappears the moment the user types, and on a phone that is the
  moment they can no longer see what the field was. If a label would be visually
  redundant (a search box, a quick-add row), it is `className="sr-only"`, still
  present.
- **Labels sit above the control**, left-aligned, `text-sm font-medium
  text-neutral-700 mb-1.5` — that is the existing `Label` component. Use it.
- **Grouping**: related fields in `grid sm:grid-cols-2 gap-4`; one column on
  mobile. Fields stack with `space-y-4`.
- **Keyboard types**, so the right keypad opens on the phone:

| Field | Attributes |
|---|---|
| Weight, price, pH | `type="number" inputMode="decimal" step="0.001"` |
| Count, PPM, quantity | `type="number" inputMode="numeric" step="1"` |
| Email | `type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}` |
| Phone | `type="tel" inputMode="tel" autoComplete="tel"` |
| VAT, codes | `autoCapitalize="characters" spellCheck={false}` |
| Postal code, city, street | `autoComplete="postal-code" / "address-level2" / "address-line1"` |
| Date / datetime | `type="date"` / `type="datetime-local"` |
| Free text over one line | `<textarea rows={3}>`, never an `<Input>` |

- **Validation timing**: validate on submit, server-side, as the authority. Use
  the browser's own constraints (`required`, `min`, `max`, `step`, `minLength`)
  to catch the cheap cases before a round trip. Never validate on keystroke —
  telling someone their email is invalid while they are typing the third
  character is noise. Re-validate a field on blur only once it has already
  failed.
- **On submit**: the submit button goes `disabled` and its label changes to the
  present participle ("Saving…", "Sending…"). This is non-negotiable — it is the
  only thing standing between a slow van connection and a duplicate email. Use
  `useActionState`'s `pending`.
- **Error wording**: say what is wrong and what to do, in one sentence,
  sentence case, no exclamation mark, no blame, no "Error:" prefix.
  - Good: "Weight must be more than 0 kg." / "This client has no email yet —
    add one on the client page." / "Could not save. Check your connection and
    try again."
  - Bad: "Invalid input!" / "Error 500" / "Oops, something went wrong."
- **Where the error appears**: field-level errors directly under the field, tied
  to it with `aria-describedby` and `aria-invalid`; form-level errors in a block
  above the submit button with `role="alert"`. After a failed submit, move focus
  to the first invalid field.
- **Destructive form controls** (remove a line item, clear a field) are never the
  element adjacent to the submit button.

```tsx
<div>
  <Label htmlFor="weightKg">Weight (kg)</Label>
  <Input
    id="weightKg" name="weightKg"
    type="number" inputMode="decimal" step="0.001" min="0.001" required
    aria-invalid={!!fieldError} aria-describedby={fieldError ? 'weightKg-error' : undefined}
    className="h-12 text-xl text-center tabular-nums"   /* big number, gloved hands */
  />
  {fieldError && (
    <p id="weightKg-error" className="mt-1 text-sm text-red-700">{fieldError}</p>
  )}
</div>
```

## 7. Feedback states

Every data surface has four states and ships all four.

**Loading.** A `loading.tsx` per route segment, rendering the page's chrome
(header, filter row) plus skeleton rows at the real row height — not a spinner,
and never nothing. All pages are `force-dynamic`; without a `loading.tsx` a tap
on the nav on a bad connection produces no visible response at all, and the user
taps again. Skeletons: `animate-pulse bg-gray-100 rounded` blocks, 5 rows.
Inline actions show their progress on the control itself ("Saving…"), never as a
page-level spinner.

**Empty.** Must contain: a plain statement of what is empty, one sentence of why
it might be, and the action that fills it.

```tsx
<Card className="p-10 text-center">
  <p className="text-gray-700">No harvest records yet.</p>
  <p className="mt-1 text-sm text-gray-500">
    Records appear here as soon as someone weighs a shelf.
  </p>
  <Link href="/harvest/new" className="mt-4 inline-block">
    <Button size="lg">Record your first harvest</Button>
  </Link>
</Card>
```

Distinguish **empty** from **filtered-empty**. Filtered-empty says what filter
is responsible and offers to clear it: "No leads with status Demo. Show all
leads." Showing "No leads yet." to someone who just picked a filter is a lie.

**Error.** An `error.tsx` per route segment: what failed, that the data is safe,
and a retry button wired to `reset()`. Plus a root `not-found.tsx`. Inline
errors state the action that failed and stay on screen until dismissed or
retried — a red glyph that fades after 1.5 s is not an error state.

**Success.** Visible, specific, and gone within ~4 s unless it carries a
consequence. Three shapes:
- navigation + a banner on the destination ("Invoice FT-2026-014 sent to
  chef@example.lu") — preferred for anything that left the building;
- an inline "Saved" marker on the field, `text-brand-700`, with the field's
  new value obviously persisted;
- for anything the user cannot verify by looking (an email, a print job), the
  banner names the recipient or the device.

Success and error text both live in a region with
`aria-live="polite"` (`aria-live="assertive"` for errors) so a screen reader and
VoiceOver on the phone announce them.

**Optimistic updates** are allowed only when all three hold: the action is
local to one row, it is reversible, and a failure can be shown on that same row.
Use them for a checkbox, a status pill, a "mark done". Do **not** use them for
money, for sending anything, for anything that mints a sequence number
(invoices), or for a delete. Those wait for the server and say "Saving…" while
they wait. An optimistic update that fails must roll the row back visually and
show the reason next to it.

## 8. Destructive and irreversible actions

Four rules.

1. **Prefer reversible.** Archive, cancel, recall — not delete. Where both
   exist, the reversible one is the visible button and the irreversible one is
   one level deeper.
2. **Every destructive or irreversible action is confirmed**, including ones
   wired straight to a server action with no client component. "It's admin-only"
   is not a confirmation.
3. **The confirmation states the consequence in numbers**, then asks. Never
   "Are you sure?". The shape is: *what will happen* · *how much of it* ·
   *whether it can be undone* · *the cheaper alternative*.
   - "Delete batch FT-B-0042 and its 32 cartridges? This cannot be undone.
     Recall instead to keep the history."
   - "Recall 18 unused cartridges in FT-B-0042? Their status becomes RECALLED.
     Cartridges already in use are untouched. This can be reversed by hand."
   - "Delete invoice FT-2026-014? It is removed completely and the sequence
     number is not reused. Set it to Cancelled instead to keep the record."
4. **The confirm control names the verb and the object** — "Delete batch", not
   "OK" — and it is the `danger` variant. The cancel control is the one focused
   when the dialog opens.

Use one in-app `ConfirmDialog` component, not the native `confirm()`. Native
`confirm()` cannot be styled, renders tiny at the top of iOS Safari, cannot say
anything in bold, cannot be read in daylight, and loses the formatting that makes
a consequence legible. One component, props
`{ title, consequence, confirmLabel, variant, onConfirm }`, used by every
destructive action in the app. It follows the dialog rules in §9.

Deletes that cascade state the cascade count. Deletes that cannot be performed
are rendered disabled with the reason in text next to them, not only in a
`title` tooltip.

## 9. Keyboard and accessibility

- **Focus is always visible.** Every interactive element carries
  `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
  focus-visible:ring-offset-2`. This belongs in the base classes of `Button`,
  `Input`, `Select`, `Label`-wrapped controls and every bare `<Link>` that acts
  as a row. Today **no file in `src/` contains the string `focus-visible`** and
  `Button` has no focus style at all — a keyboard user tabbing the invoice
  actions sees nothing move.
- **Tab order follows the visual order.** No `tabIndex` above 0. On mobile,
  where the primary action is visually last and logically primary, it is still
  last in the DOM — do not reorder with `order-*` in a way that breaks it.
- **Dialogs** (`role="dialog" aria-modal="true"`, labelled by their title via
  `aria-labelledby`): focus moves into the dialog on open and to the first
  non-destructive control; `Tab` is trapped inside; `Escape` closes; focus
  returns to the trigger on close; background scroll is locked. A click on the
  backdrop may close a dialog that holds no unsaved input, and must not close one
  that does.
- **Things that change announce themselves.** Save indicators, row counts after
  filtering, "Email sent", inline errors — all inside
  `<p aria-live="polite" className="sr-only">` or a visible region with
  `aria-live`. There is currently no `aria-live` anywhere in the codebase.
- **Nav** marks the current page with `aria-current="page"`, not only with colour.
- **Icon-only buttons** carry `aria-label`. Decorative emoji carry
  `aria-hidden="true"`; emoji that *is* the meaning gets a text label beside it.
- **Tables**: `<caption className="sr-only">`, `<th scope="col">`.
- **Images**: real `alt` text, or `alt=""` when decorative. Cycle photos get
  `alt` describing device, plant and date.
- **`prefers-reduced-motion`.** All transforms and transitions are wrapped:
  `motion-safe:transition-all motion-safe:hover:scale-[1.02]`, and
  `motion-reduce:transform-none`. `scroll-behavior: smooth` in `globals.css`
  moves inside `@media (prefers-reduced-motion: no-preference)`. We have five
  distinct `hover:scale` effects and zero motion queries today.
- **Target the real device**: test with VoiceOver on the phone once per section,
  and with the keyboard only on the desk once per section.

## 10. Writing style for UI copy

- **English, everywhere, with no exceptions.** The product UI is English; a
  Russian button label in the middle of it is a defect, not a convenience.
  Internal setup documentation may be written in any language, but then it is a
  document, not a page in the app shell.
- **Sentence case** for everything: buttons, labels, headings, menu items.
  "Save changes", not "Save Changes". `ALL CAPS` only inside a status badge, where
  it is a token rather than a word.
- **No exclamation marks.** Ever. Not in success, not in errors, not in empty
  states.
- **Say what will happen.** Buttons are verbs with objects: "Send invoice by
  email", "Record harvest", "Delete batch". Not "Submit", "OK", "Go".
- **Second person, present tense, active voice.** "Add an email on the client
  page." Not "An email must be added."
- **No jargon from the database.** The user sees "In use", not `IN_USE`; "Lost",
  not `LOST`. Map enum values to display strings in one place.
- **Numbers and dates, Luxembourg.** One formatting module (`src/lib/money.ts`,
  `src/lib/date.ts`), never an inline `toLocaleString()` in a component:
  - money: `Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })`
    → `€1,234.50`;
  - weights: `en-IE`, three decimals, explicit unit — `1.250 kg`;
  - dates: `en-IE` with `timeZone: 'Europe/Luxembourg'` → `28 Nov 2026`;
  - times: `en-IE`, 24-hour, `timeZone: 'Europe/Luxembourg'` → `14:05`.
    **Never** slice an ISO string to get a time — that prints UTC and is wrong by
    one or two hours for every reading taken in Luxembourg.
  - week numbers: ISO week, prefixed `W` — `W48`.
  - all of the above render with `tabular-nums`.
- Decimal input accepts both `.` and `,` (the existing `parseEuros` does — keep it).
- Truncate with `truncate` plus a `title`, and only where the full value is
  available elsewhere.

## 11. Performance budget

- **Server by default.** Pages, lists, tables, badges, detail views, totals: all
  server components. A page that only reads data and renders it has no
  `'use client'` at the top. `src/app/(app)` is already mostly right about this.
- **A client component is justified by exactly one of**: local UI state that
  must survive a keystroke (a wizard step, a modal's open flag, a filter typed
  into a box); a form that needs `pending` from `useActionState`; a browser API
  (clipboard, `window.print`, keyboard listeners); or an optimistic update.
  Nothing else.
- **Push `'use client'` to the leaf.** A row with one inline-editable cell makes
  that cell a client component, not the table and not the page. `NotesCell` and
  `HarvestCell` get this right.
- **Budget on a 390 px phone over 4G**: first contentful paint under 1.5 s,
  interaction-to-next-paint under 200 ms, client JS for a list page under 120 kB
  gzipped.
- Every `force-dynamic` page pairs with a `loading.tsx`, or wraps its slow
  region in `<Suspense>` with a skeleton, so the shell paints immediately. We
  have 30+ dynamic pages and zero of either.
- **No per-row network fan-out.** The cartridges hub awaits one photo request
  per row inside a `Promise.all`; with 20 active cycles that is 20 upstream
  requests the page waits on before the first byte. Batch them into one request,
  or stream the photo column in a `<Suspense>` boundary.
- `next/image` for anything from our own domain. A raw `<img>` needs explicit
  `width`/`height` or a fixed-aspect wrapper so the row does not jump.
- Lists cap at 100 rows per page with explicit pagination. 500 rows of leads,
  each with its own touch relation, is a slow query and a long document.
- Fonts: Inter and Space Grotesk are loaded from Google Fonts with a
  `<link>` in `src/app/layout.tsx`. Move them to `next/font` so they self-host,
  get preloaded and stop costing a third-party connection on every cold load in
  a van.

---

# Part 2 — Findings

Severity: **High** = blocks or endangers real daily work (data loss, cannot
complete a task on the phone, legally or financially wrong output, fails AA on a
primary surface). **Medium** = daily friction or a standards violation that will
be copied into new code. **Low** = polish.

## High

| # | File | What is wrong | Why it matters here | Fix |
|---|---|---|---|---|
| H1 | `src/app/(app)/admin/cartridges/batch/[id]/page.tsx:171` and `:179` | `recallBatch` and `deleteBatch` are plain `<form action={…}>` submits with **no confirmation of any kind**. Delete wipes the batch plus every cartridge row in it | One mis-tap on a phone — and the button label is 60 characters long, so the tap area is huge — permanently destroys a production batch and its whole history. There is no undo | `ConfirmDialog` stating the consequence and counts, per §8: "Delete batch FT-B-0042 and its 32 cartridges? This cannot be undone. Recall instead to keep the history." |
| H2 | `src/app/(app)/cartridges/page.tsx:234-291` (Active), `:368-424` (Completed) | Eight-column tables with an inline-editable notes column at `w-[26rem]` (416 px) and a 56 px photo cell, wrapped only in `overflow-x-auto`. No `md:hidden` card list. Minimum content width is roughly 1100 px | This is the daily-use surface, used standing in the growing room on a 390 px screen. The user must scroll sideways to find the harvest field, then type into a 30 px box, with the row identity scrolled off the left edge | Add the §5 dual pattern. On mobile: one card per cycle — device · slot and plant bold, day count as the big number, planted date as context, harvest grams and notes as full-width labelled fields inside the card |
| H3 | `src/app/(app)/invoices/[id]/page.tsx:149-180` | Six-column line-item table with no `md:` guard and no mobile card list, inside `<Card className="overflow-hidden">` — the overflow is **hidden**, not scrollable | At 390 px the Amount and VAT columns are clipped with no way to reach them. The user cannot check an invoice total on a phone, which is exactly what they do at a client's door | Dual pattern: table at `md:`, and a card per line (description, `qty × rate`, VAT, amount) below. Remove `overflow-hidden` from the wrapper or move it to the table's own container |
| H4 | `src/components/ui/Button.tsx:14` | Primary variant is `bg-gradient-to-r from-brand-600 to-emerald-500` with white text. White on `brand-600` is **3.30:1**; white on `emerald-500` is **2.54:1**. Label is `text-[15px] font-semibold` — not large text | The app's primary action fails WCAG AA on every screen, worst at the right-hand end where the label usually ends. In bright daylight at a trade-show stand the button reads as a green smear | `bg-brand-700 hover:bg-brand-800` (5.0:1). Keep the gradient for decorative fills only. Same change for the five hand-rolled copies of this gradient in `ActionModal.tsx:22,26`, `AgendaRow.tsx:22`, `ComposeBox.tsx:92`, `AddTaskForm.tsx:38`, `HarvestWizard.tsx:38,134,185,212` |
| H5 | `src/app/(app)/leads/[id]/ComposeBox.tsx:88-98` | The submit button has **no pending state**: no `useActionState`, no `disabled`, no label change. It sends a real email through `composeMessage` | On a van connection the button looks dead, the user taps again, and the lead gets the same email twice. There is no way to unsend | Wire `useActionState`, disable while pending, label "Sending…". Same gap in `AddTaskForm.tsx:36` and the two `<form action={…}>` submits in `AgendaRow.tsx:161,166` |
| H6 | `src/app/(app)/cartridges/PhotoCell.tsx:97,132,134` and `src/app/(app)/invoices/PrintButton.tsx:53` | Russian UI copy inside an English app: `'Удалить эту фотку безвозвратно?'`, `'🗑 Удалить'`, `'Удаляю…'`, `'Открываем печать…'`. The photo delete also uses native `confirm()` and reports failure through `alert()` | Staff who do not read Russian cannot tell what the red button in the photo viewer does — and it permanently deletes a photo from the M60 device | Translate to English, route through `ConfirmDialog` with the consequence stated, replace `alert()` with an inline error |
| H7 | `src/app/(app)/marketing/AgendaRow.tsx:166-169` | `deleteTask` submits from a lowercase 12 px `text-neutral-400` text button with **no confirmation**. Target is roughly 28×16 px; contrast is 2.52:1 | It sits 8 px from the green "Done" button in the same row. On a phone the two are one target. The user means "done" and permanently removes the task | Confirm per §8, promote to a 44 px control or move into a row overflow menu, recolour to `text-gray-600` |
| H8 | Whole app — no `loading.tsx`, no `<Suspense>`, every page `export const dynamic = 'force-dynamic'` | Tapping a nav item produces **no visual change whatsoever** until the server responds with the full HTML. Confirmed: zero matches for `loading.tsx` or `Suspense` under `src/` | In a growing room or a van the delay is seconds. The user taps again, and on a form-bearing page that is a double submit. This is the single most-felt problem on mobile | A `loading.tsx` per route segment rendering the page header plus five skeleton rows, per §7 |
| H9 | Whole app — no `error.tsx`, no `not-found.tsx`, no `global-error.tsx` | Any thrown server error (the cartridges hub calls the external M60 API per row — `fitotech-api.ts`) produces Next's default error screen with no way back | A failed upstream call makes the cartridges hub unusable with no explanation and no retry, and the user has no idea whether their last note was saved | `error.tsx` per segment: what failed, that the data is safe, a Retry button on `reset()`. Plus a root `not-found.tsx` |
| H10 | `src/app/(app)/cartridges/NotesCell.tsx:69` and `HarvestCell.tsx:55` | `border-transparent … hover:border-gray-200` — the field has **no visible boundary until hover**, which never happens on touch. No label at all (placeholder `"— add notes →"` only). `placeholder-gray-300` is 1.60:1. Height is ~30 px. Save status is a 10 px absolutely-positioned glyph with no `aria-live` that vanishes after 1.5 s | On a phone these are invisible editable fields. The user does not know the cell is editable, cannot hit it reliably with a gloved thumb, and cannot tell whether the weight they just typed reached the server | Visible `border-gray-300` at rest, `sr-only` label, `min-h-11`, `placeholder:text-gray-500`, and a save indicator in an `aria-live="polite"` region that persists on error |
| H11 | `src/app/(app)/measurements/page.tsx:64` and `:94` | Time is rendered as `r.measuredAt.toISOString().slice(11, 16)` — raw **UTC** | Every measurement timestamp is shown one or two hours earlier than when it was taken. pH and PPM readings are read against a clock; the whole log is quietly wrong | `fmtTime` in `src/lib/date.ts` using `en-IE` + `timeZone: 'Europe/Luxembourg'`, 24-hour |
| H12 | Modals: `src/app/(app)/invoices/InvoiceBuilder.tsx:502` (CatalogPicker), `src/app/(app)/marketing/ActionModal.tsx:61`, `src/app/(app)/cartridges/PhotoCell.tsx:112` | No `role="dialog"`, no `aria-modal`, no focus trap, no focus restore, no scroll lock. CatalogPicker and ActionModal do not even close on `Escape`. Confirmed: zero `role="dialog"` in `src/`. Backdrop click closes ActionModal, which may hold a half-chosen variant, and closes CatalogPicker, which holds a multi-select | Tab from inside CatalogPicker walks into the invoice form behind it and the user edits fields they cannot see. On a keyboard there is no way out but the mouse | One `Dialog` primitive per §9, used by all three |
| H13 | Touch targets under 44 px on mobile-visible controls | `ActionModal.tsx:26` trigger `h-8`; `:52` variant pills `h-7`; `:150` "skip" ~16 px; `AgendaRow.tsx:20,22` `h-8` and `:23` `delete` ~16 px; `ComposeBox.tsx:60` channel pills `h-8`, `:85,89` actions `h-9`; `LeadStatusControl.tsx:18` select `h-8`; `AddTaskForm.tsx:13,19,25,38` all `h-9`; `PhotoCell.tsx:139` close `w-8 h-8`, `:158,166` arrows `w-10 h-10`; `AppNav.tsx:145` hamburger `p-2` on a 24 px icon = 40 px; `CatalogToggle.tsx:11,25` text-only "archive"/"restore"; `leads/page.tsx:133` `h-8`; `harvest/page.tsx:92-137` filter row all `h-10` | The whole marketing workflow — the thing done daily at a stand, one-handed — is built from 28–40 px targets packed at 6–8 px apart. With wet or gloved fingers the hit rate is poor and the adjacent action is often destructive | `h-11` / `min-h-11 min-w-11` on everything a finger uses; `size="sm"` restricted to `md:`-only rows |

## Medium

| # | File | What is wrong | Why it matters here | Fix |
|---|---|---|---|---|
| M1 | 76 occurrences of `text-gray-400` / `text-neutral-400` / `text-gray-300` carrying real content — e.g. `leads/page.tsx:85` (segment), `:95` (created date), `:98` (source/product); `AgendaRow.tsx:67,68,69,150,152` (language, action, due date, notes); `cartridges/page.tsx:262,274,393,405` (slot number, data provenance); `measurements/page.tsx:63` (time) | 2.52–2.84:1 against white, far under 4.5:1 | These are the facts the user squints at in daylight: which slot, which day, when. Light grey at 10–11 px in a growing room is unreadable | `text-gray-500` (5.3:1) minimum, and `text-sm` not `text-[10px]` for anything load-bearing |
| M2 | `src/components/ui/Button.tsx:33`, `Input.tsx:12`, `Select.tsx:12`, every bare `<Link>` row | No `focus-visible` anywhere in the codebase. `Button` has **no focus style at all**. `Input`/`Select` use `focus:ring`, which also fires on mouse click | On the desk the invoice screen has eight buttons and tabbing through them shows nothing moving. Keyboard operation is guesswork | `focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2` in the base classes of all four |
| M3 | `globals.css:20` `gradient-text`, used by `PageHeader accent` on dashboard, cartridges and login | `brand-600 → emerald-500` as text colour: 3.30:1 falling to 2.54:1. Even as large text (24–30 px bold) the emerald end fails the 3:1 threshold | Page titles are the orientation cue; they wash out in daylight | `text-gray-900`, or a gradient that ends no lighter than `brand-700` |
| M4 | `src/app/(app)/invoices/StatusBadge.tsx:5` (`DRAFT`), `leads/LeadStatusBadge.tsx:9` (`LOST`) | `text-neutral-500` on `bg-neutral-100` = **4.35:1** at 11 px uppercase | Draft and Lost are the two states you scan a list for | `text-neutral-700` on `bg-neutral-100` (8.1:1), and `text-xs` not `text-[11px]` |
| M5 | `src/app/(app)/marketing/AddTaskForm.tsx:9-35` | Three controls, **zero labels** — placeholder and `title=` only. `title` does not appear on touch at all | On a phone, as soon as you type the task title the datetime and type fields have no identification | `sr-only` `Label` on each, and `h-11` |
| M6 | `src/app/(app)/invoices/InvoiceBuilder.tsx:343-383` | Quantity, rate and VAT inputs have no labels; the `text-[10px]` captions ("pcs", "€/unit", "VAT") sit *below* the field and are not associated with it | Invoice amounts are typed into unlabelled 11 px-captioned boxes. A rate typed into the quantity field is a wrong invoice sent to a client | `sr-only` labels plus visible `text-xs` captions wired with `aria-describedby`. Also `aria-live` on the running total so the recalculated figure is announced |
| M7 | Every form: `HarvestForm.tsx:170`, `MeasurementForm.tsx:112`, `ClientForm.tsx:89`, `InvoiceBuilder.tsx:441`, `LoginForm.tsx:28`, `ChangePasswordForm.tsx:47`, `SendEmailButton.tsx:47` | Errors render as a bare `<div className="text-sm text-red-600">`: no `role="alert"`, no `aria-live`, not tied to any field, no focus move, and often below the fold on a phone | A failed save on mobile looks like nothing happened. The user retypes or taps again | `role="alert"` block above the submit button; field errors with `aria-describedby`/`aria-invalid`; focus the first invalid field |
| M8 | `src/app/(app)/layout.tsx:15-25` | Sign-out is inside `className="hidden md:block"`, and `AppNav`'s mobile menu (`:199-207`) only links to the account page | **You cannot sign out on a phone.** For a shared device in a growing room that is a real exposure | Add a sign-out item to the mobile menu footer |
| M9 | `src/app/(app)/leads/page.tsx:72-73` | Filtered-empty shows "No leads yet." with no action, even when a status filter is active | Tells the user their database is empty when they just tapped "Demo" | "No leads with status Demo." plus a "Show all leads" link, per §7 |
| M10 | Five `hover:scale` / `scale-105` effects (`Button.tsx:14`, `ActionModal.tsx:22,26`, `AgendaRow.tsx:22`, `ComposeBox.tsx:92`, `HarvestWizard.tsx:134,185,212`) and `globals.css:7` `scroll-behavior: smooth` | Zero `prefers-reduced-motion` handling in the codebase | Motion sensitivity, and scaling buttons under a moving thumb make targets drift | `motion-safe:` prefixes; wrap smooth scrolling in a no-preference query |
| M11 | `src/app/(app)/invoices/[id]/page.tsx:48-85` | Up to **eight** `size="md"` buttons in the `PageHeader` actions, wrapping. `Delete` sits directly beside `Edit` at identical size and weight | On a 390 px screen that is four rows of buttons above the invoice, with the irreversible one in the grid. The actual content starts below the fold | One primary action (Send / Mark as paid), the rest in a "More" menu; Delete at the bottom of the menu, separated, `danger` variant |
| M12 | `src/app/(app)/clients/ClientForm.tsx:32-86` | No `autoComplete` on name, email, phone, street, postal code, city, country. `notes` is an `<Input>`, not a `<textarea>` | Typing a full client address one-handed in a van, with no autofill, is the slowest thing in the app | `autoComplete` per §6; `<textarea rows={3}>` for notes |
| M13 | `src/app/(app)/leads/[id]/ComposeBox.tsx:72-80` | Subject and body have no labels, only placeholders | The body field is where an outbound email is written. Once typing starts, nothing on screen says whether this is the subject or the body | `sr-only` labels |
| M14 | `src/lib/date.ts:1-5` vs `src/lib/money.ts:2` | Dates use `en-GB`, money uses `en-IE`; no `timeZone` is passed anywhere, so every date renders in the server's zone | Two locales in one invoice; and a harvest recorded at 00:30 local can display as the previous day | Standardise on `en-IE` + `timeZone: 'Europe/Luxembourg'` in both modules; add `fmtTime` and `fmtDateTime` |
| M15 | `src/app/(app)/cartridges/page.tsx:276` (`Day`), `HarvestCell.tsx:55` (grams), `:340-343` (batch counts) | No `tabular-nums` on numeric columns | Day counts and stock counts jitter column-to-column, which defeats scanning a column of numbers | Add `tabular-nums` to every numeric cell |
| M16 | `leads/page.tsx:34` (`take: 500`), `invoices/page.tsx:43` (200), `harvest/page.tsx:43` (200), `measurements/page.tsx:13` (100) | No pagination. Leads additionally includes every `touches` row per lead | 500 leads with relations is a slow dynamic query on every nav, and a very long document to scroll one-handed | Cap at 100 with pagination; keep the "N shown · M total" subtitle, which is already honest |
| M17 | `src/app/(app)/cartridges/page.tsx:124-142` | `attachPhotos` awaits one external M60 request **per row** before the page can render | 20 active cycles = 20 serial-ish upstream calls in the critical path of the most-used page, with no fallback if the device is offline | Batch into one upstream call, or move the photo column into a `<Suspense>` boundary with a skeleton |
| M18 | `src/app/(app)/admin/catalog/CatalogToggle.tsx:9-16,24-31` | Archive/restore are bare 12 px lowercase text buttons, `text-gray-500`, no confirmation, and the only statement of what they do is a `title` tooltip | Mutating actions that are invisible on touch and unexplained on mobile | 44 px control with a visible word, and confirmation per §8 |
| M19 | `src/app/manifest.ts:12` | `theme_color: '#3b82f6'` — blue, from a template. Brand is `#16a34a` | Installed as a PWA on the phone (which `display: standalone` invites), the status bar and task-switcher render in the wrong brand colour | `#15803d` |
| M20 | `src/app/(app)/print-helper/page.tsx` (entire file) | A full page inside the app shell, in Russian, with `PageHeader`/`Card` chrome | Staff who do not read Russian hit a wall; and it sets the precedent H6 came from | Translate, or move it out of `(app)` into a document |
| M21 | Ad-hoc button class strings: `ActionModal.tsx:21-26,52`, `AgendaRow.tsx:19-23`, `ComposeBox.tsx:60,85,89`, `AddTaskForm.tsx:13,38`, `leads/page.tsx:133`, `harvest/page.tsx:130,137`, `cartridges/page.tsx:221,442-456` | Buttons, inputs and selects re-declared inline instead of using `Button`/`Input`/`Select` | Every contrast, focus-ring and target-size fix has to be made in a dozen places, and new sections will copy whichever one they find first | Route everything through the `ui/` primitives; add `pill` and `tab` variants to `Button` for the cases that genuinely differ |
| M22 | `src/app/(app)/harvest/page.tsx:88-142` | Filter row is five `h-10` controls in `grid-cols-2` with no labels, requiring an explicit "Apply" | 40 px targets, and two unlabelled date fields where "From" and "To" exist only as ignored `placeholder` attributes (`type="date"` does not render a placeholder) | `h-11`, `sr-only` labels, and visible "From"/"To" labels |
| M23 | `src/app/(app)/marketing/ActionModal.tsx:76`, `InvoiceBuilder.tsx:518` | Modal close buttons are `×`/`×` glyphs at `p-2` with large font sizes — effective target ~36 px, and the glyph is a multiplication sign rather than an icon | The most-used escape hatch in the marketing flow is the hardest thing on the screen to hit | 44 px icon button with an SVG and `aria-label="Close"` |
| M24 | `src/app/layout.tsx:13-18` | Inter and Space Grotesk loaded via a Google Fonts `<link>` | A third-party render-blocking connection on every cold load, including in a van on a weak signal | `next/font/google`, self-hosted and preloaded |

## Low

| # | File | What is wrong | Fix |
|---|---|---|---|
| L1 | `globals.css:16` `.glass` (`bg-white/70 backdrop-blur-xl`) on the sticky header over a gradient body | Header text sits on a semi-transparent blur, so its contrast varies with the content scrolling under it. Raise to `bg-white/90` and drop the blur on mobile |
| L2 | `src/components/Brand.tsx:15` | The word "Fitotech" is `hidden sm:inline`, so the phone header shows only a 36 px logo next to a hamburger — no page or app identity |
| L3 | `src/app/(app)/cartridges/PhotoCell.tsx:20` | Empty marker is `text-gray-300` (1.60:1). Use `text-gray-500` and an explicit "No photo" on mobile |
| L4 | `src/app/(app)/invoices/InvoiceBuilder.tsx:307-315` | "Remove" line is a 12 px `text-red-600` text link with no confirmation. Pre-save, so low stakes, but it should be a 44 px control, and removing a line with data entered deserves a confirm |
| L5 | `src/app/(app)/harvest/HarvestWizard.tsx:161` | White on `from-amber-500 to-amber-600` for the selected experimental module = 2.14:1. Use `bg-amber-700` |
| L6 | `src/app/(app)/harvest/HarvestWizard.tsx:352-366` | Step back-navigation is `hidden sm:flex` at `text-gray-400` — the desktop convenience is invisible, and absent on the device the wizard was built for |
| L7 | `src/components/AppNav.tsx:99-112` | Nav marks the active item with colour and weight but no `aria-current="page"` |
| L8 | `src/app/login/page.tsx:8-9` | Two 400–500 px `blur-3xl` decorative circles, composited on every login paint, for no informational value |
| L9 | `src/app/(app)/measurements/page.tsx:73` | `truncate max-w-[240px]` on notes with no `title`, so the hidden text is unreachable on desktop and absent on mobile |
| L10 | `src/app/(app)/leads/page.tsx:20` | `'⭐ Ambassadors'` in a filter label and a bare `⭐` at `:83` with meaning carried only by a `title` tooltip — colour/emoji without an accessible text equivalent |

## Already good — leave alone

- **The dual table/card list pattern** in `harvest/page.tsx:157-213` and
  `measurements/page.tsx:40-103`. This is the standard; §5 just writes it down.
- **The harvest wizard** (`HarvestWizard.tsx`): three steps, 48–80 px targets,
  a 56 px centered numeric field with `inputMode="decimal"`, a summary before
  submit. This is the best mobile thinking in the codebase and the model for
  Orders' create flow.
- **Form structure** in `HarvestForm`, `MeasurementForm`, `ClientForm`,
  `LoginForm`, `ChangePasswordForm`: `Label htmlFor` on every field, correct
  `inputMode` and `step`, `useActionState` pending with a participle label,
  Cancel beside a flex-1 primary. Only the error presentation needs work (M7).
- **Empty states** on clients, harvest, measurements, invoices and the three
  cartridges views: all present, all with a next action.
- **Status badges** carry their word as well as their colour — the §3 rule is
  already respected; only the two grey pairs fail contrast (M4).
- **`tabular-nums`** on dashboard stats, harvest weights, invoice money.
- **Server-first architecture**: `'use client'` is on leaves, not pages.
  `NotesCell`, `HarvestCell` and `PhotoCell` are the right granularity.
- **Confirmation coverage** on invoices (delete, cancel, send, duplicate),
  clients (archive), users (deactivate), harvest and measurements (delete) — the
  habit exists and the wording mostly states the consequence. It needs a
  component instead of `confirm()` (§8), not a culture change.
- **Money handling**: cents as integers, `centsToEur` in one place, `en-IE`.

---

## The five changes that would do the most

1. **Make the primary colour pass AA.** `Button`'s primary variant becomes
   `bg-brand-700 hover:bg-brand-800`, `gradient-text` stops being a text colour,
   `text-brand-600` becomes `text-brand-700`, and the eight hand-rolled copies of
   the green gradient are replaced by `<Button>`. One afternoon; fixes the
   contrast of the most-pressed element on every screen, including in daylight.
   (H4, M3, M21)

2. **Put the §5 list pattern on the three surfaces that lack it**: the cartridges
   Active and Completed tables, the invoice line-item table, and the batch detail
   table. This is what makes the phone usable in the growing room, and it is the
   pattern Orders, Tasks, Contacts and Documents will be built from — so it has
   to exist in the codebase before they arrive. (H2, H3)

3. **Ship a `ConfirmDialog` and route every destructive action through it**,
   starting with batch recall and batch delete, which have no confirmation at
   all today, and the task delete sitting 8 px from "Done". The dialog states
   the consequence with counts and names the verb. (H1, H6, H7, M18)

4. **Add the missing feedback layer**: a `loading.tsx` and an `error.tsx` per
   route segment, a pending state on every submit that leaves the building
   (ComposeBox, AddTaskForm, the agenda forms), and an `aria-live` region for
   save and send results. Nothing in this app currently tells a user on a slow
   connection that it heard them — which is also how duplicate emails get sent.
   (H5, H8, H9, H10, M7)

5. **Raise the touch and contrast floor across the marketing and inline-edit
   surfaces**: 44 px minimum, visible borders at rest instead of on hover,
   `focus-visible` rings in the four `ui/` primitives, and no `gray-400` or
   lighter on text. These are mechanical edits across roughly fifteen files, and
   they are what the difference between "works at a desk" and "works with gloves
   on" is made of. (H10, H13, M1, M2)
