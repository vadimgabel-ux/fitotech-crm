import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  await requireAdmin();

  const [
    userCount,
    productCount,
    plantCount,
    moduleCount,
    clientCount,
    cartridgeStock,
    cartridgeInUse,
    cartridgeCompleted,
  ] = await Promise.all([
    prisma.user.count({ where: { active: true } }),
    prisma.product.count({ where: { active: true } }),
    prisma.plantType.count({ where: { active: true } }),
    prisma.growModule.count({ where: { active: true } }),
    prisma.client.count({ where: { active: true } }),
    prisma.cartridge.count({ where: { status: 'STOCK' } }),
    prisma.cartridge.count({ where: { status: 'IN_USE' } }),
    prisma.cartridge.count({ where: { status: 'COMPLETED' } }),
  ]);

  const tiles = [
    { href: '/clients', title: 'Clients', desc: `${clientCount} active` },
    { href: '/admin/company', title: 'Company', desc: 'Invoice header, VAT, IBAN, counter' },
    { href: '/admin/users', title: 'Users', desc: `${userCount} active` },
    { href: '/admin/products', title: 'Products', desc: `${productCount} SKUs — prices & VAT` },
    {
      href: '/admin/catalog',
      title: 'Catalog',
      desc: `${plantCount} plants · ${moduleCount} modules`,
    },
    { href: '/admin/cartridges', title: 'Cartridges', desc: `${cartridgeStock} in stock · ${cartridgeInUse} in use` },
    {
      href: '/admin/equipment',
      title: 'Equipment link',
      desc: 'Which CRM client each equipment-server client is',
    },
    {
      href: '/admin/experiments',
      title: 'Experiment journal',
      desc: `${cartridgeCompleted} completed cycles`,
    },
  ];

  return (
    <div>
      <PageHeader title="Settings" accent />
      <div className="grid sm:grid-cols-2 gap-4">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href}>
            <Card className="hover:border-brand-400 hover:shadow-md transition">
              <CardBody>
                <div className="font-display font-semibold text-lg text-gray-900">
                  {t.title}
                </div>
                <div className="text-sm text-gray-500 mt-1">{t.desc}</div>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
