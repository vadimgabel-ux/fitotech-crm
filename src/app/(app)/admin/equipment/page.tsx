// Linking a CRM client to the equipment-server client it is.
//
// WHICH SIDE OWNS THE LINK, and why this screen writes through instead of
// saving locally:
//
// The equipment server's `clients.crm_client_id` is the link. It already
// existed, and several code paths over there read it to decide which CRM
// client to allocate cartridges to and whose balance to charge. A second
// copy in Postgres would be a second truth, and the first time the two
// disagreed somebody would be billed for somebody else's cartridges. So
// this screen is a window onto that column, not a mirror of it — and there
// is no Prisma migration behind this page.
//
// It is also the right direction on cardinality: four equipment clients
// against fifty CRM clients. The nullable reference belongs on the small
// side, where almost every row has one, rather than on the large side,
// where almost none would.

import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { fetchEquipmentClients, fetchFleetSummary, failureMessage } from '@/lib/devices';
import { LinkForm, type CrmOption } from './LinkForm';

export const dynamic = 'force-dynamic';

export default async function EquipmentPage() {
  await requireAdmin();

  const [equipment, summary, crmClients] = await Promise.all([
    fetchEquipmentClients(),
    fetchFleetSummary(),
    prisma.client.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  const options: CrmOption[] = crmClients;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Equipment link"
        subtitle="Which CRM client each equipment-server client is"
        accent
      />

      <Card>
        <CardBody>
          <p className="max-w-prose text-sm text-neutral-600">
            A growing module belongs to a client on the equipment server, not in the CRM. Linking
            the two records here is what makes a client&apos;s modules appear on their page in this
            CRM. The link is stored on the equipment server, so saving below writes to it.
          </p>
        </CardBody>
      </Card>

      {/* The park, as context. It is also where "no client" is stated as the
          ordinary thing it is, so nobody reads eleven unassigned modules as
          eleven jobs half done. */}
      {summary.ok ? (
        <Card className="mt-4">
          <CardBody>
            <div className="font-display font-semibold">The park</div>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Modules" value={summary.summary.devices.total} />
              <Stat label="Online" value={summary.summary.devices.online} />
              <Stat label="At clients" value={summary.summary.devices.at_clients} />
              <Stat label="Our own" value={summary.summary.devices.our_own} />
            </dl>
            <p className="mt-3 max-w-prose text-sm text-neutral-600">
              {summary.summary.devices.our_own} modules have no client. That is Fitotech&apos;s own
              production equipment — the FT-100s, the M60s and the M30s waiting on planned
              customer deliveries — and it is a normal, permanent state, not a setup left
              unfinished.
            </p>
          </CardBody>
        </Card>
      ) : (
        <Card className="mt-4">
          <CardBody>
            <div className="font-display font-semibold mb-1">The park</div>
            <p className="max-w-prose text-sm text-neutral-600">
              {failureMessage(summary.failure)}
            </p>
          </CardBody>
        </Card>
      )}

      {/* The clients themselves. */}
      {!equipment.ok ? (
        <Card className="mt-4">
          <CardBody>
            <div className="font-display font-semibold mb-1">Equipment-server clients</div>
            <p className="max-w-prose text-sm text-neutral-600">
              {failureMessage(equipment.failure)} Nothing can be linked until it answers again;
              no link has been changed.
            </p>
          </CardBody>
        </Card>
      ) : equipment.clients.length === 0 ? (
        <Card className="mt-4">
          <CardBody>
            <div className="font-display font-semibold mb-1">Equipment-server clients</div>
            <p className="max-w-prose text-sm text-neutral-600">
              The equipment server has no clients registered. A client appears there when a module
              is handed over to somebody, and can be linked here afterwards.
            </p>
          </CardBody>
        </Card>
      ) : (
        <ul className="mt-4 space-y-4">
          {equipment.clients.map((c) => {
            const linkedTo = c.crm_client_id
              ? crmClients.find((x) => x.id === c.crm_client_id)
              : undefined;
            return (
              <li key={c.id}>
                <Card>
                  <CardBody>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="font-display font-semibold text-neutral-900">
                        {c.company || `Unnamed client #${c.id}`}
                      </div>
                      <div className="text-sm text-neutral-500 tabular-nums">
                        {c.device_count} {c.device_count === 1 ? 'module' : 'modules'}
                      </div>
                    </div>

                    <div className="mt-0.5 text-xs text-neutral-500">
                      {[`Equipment client #${c.id}`, c.phone, c.address].filter(Boolean).join(' · ')}
                    </div>

                    {/* The state in words, then — if there is somewhere to
                        go — a link with a box around it. An underlined
                        phrase inside a sentence is 17 px tall and not a
                        touch target (ui-guidelines §4). */}
                    <p className="mt-2 max-w-prose text-sm text-neutral-600">
                      {c.crm_client_id ? (
                        linkedTo ? (
                          <>
                            Linked to <span className="font-medium text-neutral-900">{linkedTo.name}</span>
                          </>
                        ) : (
                          // A link pointing at a CRM client that is archived
                          // or gone. Said out loud, because otherwise these
                          // modules show up on nobody's page and no screen
                          // explains why.
                          <>
                            Linked to a CRM client that is archived or no longer exists. Pick a
                            current one below, or clear the link.
                          </>
                        )
                      ) : (
                        'Not linked to a CRM client, so these modules appear on nobody’s page.'
                      )}
                    </p>

                    {linkedTo && (
                      <Link
                        href={`/clients/${linkedTo.id}/edit`}
                        className="-mx-3 mt-1 inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-brand-700 hover:underline active:bg-brand-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Open {linkedTo.name}
                      </Link>
                    )}

                    <LinkForm
                      equipmentClientId={c.id}
                      currentCrmClientId={c.crm_client_id}
                      currentCompany={c.company}
                      options={options}
                    />
                  </CardBody>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className="mt-0.5 font-display text-2xl font-bold leading-none text-neutral-900 tabular-nums">
        {value}
      </dd>
    </div>
  );
}
