import React from 'react';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  pdf,
} from '@react-pdf/renderer';

const CLIENT_NAME = 'RESUMA S.A.';
const DAYS = 30;
const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const TARGET_DAYS = [1, 3, 5] as const; // Mon, Wed, Fri

const BRAND = '#16a34a';
const TEXT = '#111111';
const MUTED = '#666666';
const BORDER = '#e5e5e5';
const SOFT = '#f0fdf4';

const s = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    fontSize: 10,
    fontFamily: 'Helvetica',
    color: TEXT,
    lineHeight: 1.45,
  },
  accent: { height: 3, backgroundColor: BRAND, marginBottom: 24 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  h1: {
    fontSize: 22,
    fontFamily: 'Helvetica-Bold',
    color: TEXT,
    lineHeight: 1.1,
    marginBottom: 4,
  },
  subtitle: { fontSize: 10, color: MUTED, lineHeight: 1.2 },
  meta: { fontSize: 9, color: MUTED, textAlign: 'right' },
  logoImg: { width: 36, height: 36, objectFit: 'contain' },

  summary: {
    backgroundColor: SOFT,
    padding: 12,
    borderRadius: 6,
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  sumCell: { alignItems: 'center' },
  sumLabel: {
    fontSize: 8,
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sumValue: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: BRAND,
    marginTop: 2,
  },

  dayBlock: { marginBottom: 20 },
  dayTitle: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 4,
  },
  dayMeta: { fontSize: 9, color: MUTED, marginBottom: 8 },

  tableHead: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: TEXT,
    paddingBottom: 4,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingVertical: 5,
  },
  th: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    color: MUTED,
    textTransform: 'uppercase',
  },
  td: { fontSize: 10 },
  colName: { flex: 0.55 },
  colTotal: { flex: 0.25, textAlign: 'right' },
  colAvg: { flex: 0.2, textAlign: 'right' },

  emptyRow: { fontSize: 10, color: MUTED, fontStyle: 'italic', paddingVertical: 8 },

  shipDate: { flex: 0.2 },
  shipDow: { flex: 0.18 },
  shipTotal: { flex: 0.13, textAlign: 'right' },
  shipItems: { flex: 0.49, fontSize: 8.5, color: MUTED },

  footer: {
    position: 'absolute',
    bottom: 24,
    left: 48,
    right: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: MUTED,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 8,
  },
});

function loadLogo(): Buffer | null {
  const candidates = [
    path.join(process.cwd(), 'public', 'images', 'logo.png'),
    '/app/public/images/logo.png',
  ];
  for (const p of candidates) {
    try {
      return readFileSync(p);
    } catch {
      // try next
    }
  }
  return null;
}

type WeekdayData = {
  dow: number;
  name: string;
  shipments: number;
  totalQty: number;
  avgQty: number;
  products: { name: string; total: number; avg: number }[];
};

type Shipment = {
  date: Date;
  weekday: string;
  totalPcs: number;
  items: { name: string; qty: number }[];
};

type ReportData = {
  client: string;
  since: Date;
  until: Date;
  totalShipments: number;
  days: WeekdayData[];
  otherDaysNote: string | null;
  shipments: Shipment[];
};

async function buildData(): Promise<ReportData> {
  const prisma = new PrismaClient();
  try {
    const client = await prisma.client.findFirst({ where: { name: CLIENT_NAME } });
    if (!client) throw new Error(`Client not found: ${CLIENT_NAME}`);

    const since = new Date();
    since.setDate(since.getDate() - DAYS);
    since.setHours(0, 0, 0, 0);
    const until = new Date();

    const invoices = await prisma.invoice.findMany({
      where: {
        clientId: client.id,
        issuedAt: { gte: since },
        status: { not: 'CANCELLED' },
      },
      include: { items: true },
      orderBy: { issuedAt: 'asc' },
    });

    const shipments: Shipment[] = invoices.map((inv) => ({
      date: inv.issuedAt,
      weekday: DAY_NAMES[inv.issuedAt.getUTCDay()],
      totalPcs: inv.items.reduce((s, it) => s + it.quantity, 0),
      items: inv.items
        .map((it) => ({ name: it.description, qty: it.quantity }))
        .sort((a, b) => b.qty - a.qty),
    }));

    const days: WeekdayData[] = TARGET_DAYS.map((dow) => {
      const batch = invoices.filter((i) => i.issuedAt.getUTCDay() === dow);
      const name = DAY_NAMES[dow];
      const totalQty = batch.reduce(
        (s, i) => s + i.items.reduce((q, it) => q + it.quantity, 0),
        0,
      );
      const byProduct = new Map<string, number>();
      for (const inv of batch) {
        for (const it of inv.items) {
          byProduct.set(it.description, (byProduct.get(it.description) ?? 0) + it.quantity);
        }
      }
      const products = Array.from(byProduct.entries())
        .map(([n, qty]) => ({
          name: n,
          total: qty,
          avg: batch.length > 0 ? qty / batch.length : 0,
        }))
        .sort((a, b) => b.total - a.total);

      return {
        dow,
        name,
        shipments: batch.length,
        totalQty,
        avgQty: batch.length > 0 ? totalQty / batch.length : 0,
        products,
      };
    });

    // Note if there were shipments on other days
    const targetSet = new Set<number>(TARGET_DAYS);
    const otherDays = invoices.filter((i) => !targetSet.has(i.issuedAt.getUTCDay()));
    const otherNote =
      otherDays.length > 0
        ? `Note: ${otherDays.length} shipment(s) outside Mon/Wed/Fri are excluded from this report.`
        : null;

    return {
      client: client.name,
      since,
      until,
      totalShipments: invoices.length,
      days,
      otherDaysNote: otherNote,
      shipments,
    };
  } finally {
    await prisma.$disconnect();
  }
}

const LOGO = loadLogo();

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Report({ data }: { data: ReportData }) {
  const generated = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.accent} />
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {LOGO && <Image style={s.logoImg} src={LOGO as never} />}
            <View>
              <Text style={s.h1}>Delivery Analytics</Text>
              <Text style={s.subtitle}>{data.client}</Text>
            </View>
          </View>
          <View>
            <Text style={s.meta}>Period: {fmtDate(data.since)} – {fmtDate(data.until)}</Text>
            <Text style={s.meta}>Weekdays: Monday · Wednesday · Friday</Text>
            <Text style={s.meta}>Generated: {generated}</Text>
          </View>
        </View>

        {/* Summary */}
        <View style={s.summary}>
          <View style={s.sumCell}>
            <Text style={s.sumLabel}>Period</Text>
            <Text style={s.sumValue}>{DAYS} days</Text>
          </View>
          <View style={s.sumCell}>
            <Text style={s.sumLabel}>Total shipments</Text>
            <Text style={s.sumValue}>{data.totalShipments}</Text>
          </View>
          <View style={s.sumCell}>
            <Text style={s.sumLabel}>Mon · Wed · Fri</Text>
            <Text style={s.sumValue}>
              {data.days[0].shipments} · {data.days[1].shipments} · {data.days[2].shipments}
            </Text>
          </View>
        </View>

        {/* Per-weekday blocks */}
        {data.days.map((d) => (
          <View key={d.dow} style={s.dayBlock} wrap={false}>
            <Text style={s.dayTitle}>{d.name}</Text>
            <Text style={s.dayMeta}>
              {d.shipments} shipment{d.shipments === 1 ? '' : 's'} ·{' '}
              {d.totalQty} pcs total ·{' '}
              {d.shipments > 0 ? `${d.avgQty.toFixed(1)} pcs on average` : '—'}
            </Text>

            {d.products.length === 0 ? (
              <Text style={s.emptyRow}>No deliveries on this weekday in the period.</Text>
            ) : (
              <View>
                <View style={s.tableHead}>
                  <Text style={[s.th, s.colName]}>Product</Text>
                  <Text style={[s.th, s.colTotal]}>Total, pcs</Text>
                  <Text style={[s.th, s.colAvg]}>Avg / shipment</Text>
                </View>
                {d.products.map((p) => (
                  <View key={p.name} style={s.tableRow}>
                    <Text style={[s.td, s.colName]}>{p.name}</Text>
                    <Text style={[s.td, s.colTotal]}>{p.total}</Text>
                    <Text style={[s.td, s.colAvg]}>{p.avg.toFixed(1)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))}

        {data.otherDaysNote && (
          <Text style={{ fontSize: 9, color: MUTED, marginTop: 8, fontStyle: 'italic' }}>
            {data.otherDaysNote}
          </Text>
        )}

        <View style={s.footer} fixed>
          <Text>Fitotech SARL · LU35080657</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        <View style={s.accent} />
        <Text style={s.h1}>Daily shipments</Text>
        <Text style={s.subtitle}>
          All {data.shipments.length} deliveries to {data.client} in the period,
          chronological.
        </Text>

        <View style={[s.tableHead, { marginTop: 18 }]}>
          <Text style={[s.th, s.shipDate]}>Date</Text>
          <Text style={[s.th, s.shipDow]}>Weekday</Text>
          <Text style={[s.th, s.shipTotal]}>Pcs</Text>
          <Text style={[s.th, s.shipItems]}>Products</Text>
        </View>
        {data.shipments.length === 0 ? (
          <Text style={s.emptyRow}>No shipments in this period.</Text>
        ) : (
          data.shipments.map((sh, i) => (
            <View key={i} style={s.tableRow} wrap={false}>
              <Text style={[s.td, s.shipDate]}>{fmtDate(sh.date)}</Text>
              <Text style={[s.td, s.shipDow]}>{sh.weekday}</Text>
              <Text style={[s.td, s.shipTotal, { fontFamily: 'Helvetica-Bold' }]}>
                {sh.totalPcs}
              </Text>
              <Text style={[s.td, s.shipItems]}>
                {sh.items.map((it) => `${it.name} ${it.qty}`).join(' · ')}
              </Text>
            </View>
          ))
        )}

        <View style={s.footer} fixed>
          <Text>Fitotech SARL · LU35080657</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as unknown as ArrayBuffer));
  }
  return Buffer.concat(chunks);
}

async function main() {
  const data = await buildData();
  const stream = (await pdf(<Report data={data} />).toBuffer()) as unknown as NodeJS.ReadableStream;
  const buf = await streamToBuffer(stream);
  const out = process.argv[2] ?? '-';
  if (out === '-') {
    process.stdout.write(buf);
  } else {
    writeFileSync(out, buf);
    console.log(`Wrote ${out} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
