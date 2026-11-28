import { Document, Page, View, Text, Image, StyleSheet } from '@react-pdf/renderer';
import { centsToWords } from '@/lib/numberToWords';

type InvoiceData = {
  number: string;
  issuedAt: Date;
  dueAt: Date | null;
  notes: string | null;
  subtotalCents: number;
  vatCents: number;
  totalCents: number;
  client: {
    name: string;
    vatNumber: string | null;
    street: string | null;
    city: string | null;
    postalCode: string | null;
    country: string;
  };
  items: {
    description: string;
    quantity: number;
    unit: string;
    unitPriceCents: number;
    vatRate: string | number;
    subtotalCents: number;
  }[];
};

type CompanyData = {
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string | null;
  city: string | null;
  country: string;
  vatNumber: string | null;
  iban: string | null;
  bic: string | null;
  email: string;
  website: string | null;
  invoiceFooter: string | null;
};

const BRAND = '#16a34a';
const BORDER = '#e5e5e5';
const TEXT = '#111';
const MUTED = '#666';

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    fontSize: 9.5,
    fontFamily: 'Helvetica',
    color: TEXT,
    lineHeight: 1.4,
  },
  accent: {
    height: 3,
    backgroundColor: BRAND,
    marginBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 28,
  },
  logoImg: { width: 38, height: 38, objectFit: 'contain' },
  invoiceLabel: { fontSize: 11, color: MUTED, letterSpacing: 2 },
  invoiceNumber: { fontSize: 20, fontFamily: 'Helvetica-Bold', marginTop: 2 },

  twoCols: { flexDirection: 'row', gap: 32, marginBottom: 28 },
  col: { flex: 1 },
  colLabel: {
    fontSize: 8,
    letterSpacing: 1,
    color: MUTED,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  colName: { fontFamily: 'Helvetica-Bold', fontSize: 11, marginBottom: 2 },
  colLine: { color: TEXT },
  colMuted: { color: MUTED, fontSize: 9 },

  metaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 40,
    marginBottom: 20,
  },
  metaItem: { alignItems: 'flex-end' },
  metaLabel: { fontSize: 8, letterSpacing: 1, color: MUTED, textTransform: 'uppercase' },
  metaValue: { fontFamily: 'Helvetica-Bold', fontSize: 10, marginTop: 2 },

  table: { borderTopWidth: 1, borderTopColor: BORDER },
  tableHead: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    alignItems: 'flex-start',
  },
  th: { fontSize: 8, letterSpacing: 1, color: MUTED, textTransform: 'uppercase' },
  colIdx: { width: 20 },
  colDesc: { flex: 1, paddingRight: 8 },
  colQty: { width: 55, textAlign: 'right' },
  colRate: { width: 55, textAlign: 'right' },
  colAmt: { width: 65, textAlign: 'right' },

  totals: {
    marginTop: 16,
    alignSelf: 'flex-end',
    width: 240,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  totalsFinal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: TEXT,
    fontFamily: 'Helvetica-Bold',
    fontSize: 12,
  },

  inWords: {
    marginTop: 20,
    fontSize: 9,
    color: MUTED,
    fontStyle: 'italic',
  },

  footer: {
    marginTop: 32,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 9,
    color: MUTED,
  },
  footerCol: { flex: 1 },
  footerLabel: { fontSize: 7, letterSpacing: 1, color: MUTED, textTransform: 'uppercase' },
  footerValue: { color: TEXT, marginTop: 2 },
});

function fmtMoney(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function InvoicePdf({
  invoice,
  company,
  logo,
}: {
  invoice: InvoiceData;
  company: CompanyData;
  logo?: Buffer | Uint8Array | string;
}) {
  const companyLines = [
    company.addressLine1,
    company.addressLine2,
    [company.postalCode, company.city].filter(Boolean).join(' '),
    company.country,
  ].filter(Boolean) as string[];

  const clientLines = [
    invoice.client.street,
    [invoice.client.postalCode, invoice.client.city].filter(Boolean).join(' '),
    invoice.client.country,
  ].filter(Boolean) as string[];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.accent} />

        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {logo ? (
              <Image style={styles.logoImg} src={logo as never} />
            ) : (
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 8,
                  backgroundColor: BRAND,
                }}
              />
            )}
            <Text style={{ fontSize: 14, fontFamily: 'Helvetica-Bold' }}>{company.name}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.invoiceLabel}>INVOICE</Text>
            <Text style={styles.invoiceNumber}>{invoice.number}</Text>
          </View>
        </View>

        <View style={styles.twoCols}>
          <View style={styles.col}>
            <Text style={styles.colLabel}>From</Text>
            <Text style={styles.colName}>{company.name}</Text>
            {companyLines.map((l, i) => (
              <Text key={i} style={styles.colLine}>
                {l}
              </Text>
            ))}
            {company.vatNumber && (
              <Text style={styles.colMuted}>VAT {company.vatNumber}</Text>
            )}
            <Text style={styles.colMuted}>{company.email}</Text>
          </View>

          <View style={styles.col}>
            <Text style={styles.colLabel}>Bill to</Text>
            <Text style={styles.colName}>{invoice.client.name}</Text>
            {clientLines.map((l, i) => (
              <Text key={i} style={styles.colLine}>
                {l}
              </Text>
            ))}
            {invoice.client.vatNumber && (
              <Text style={styles.colMuted}>VAT {invoice.client.vatNumber}</Text>
            )}
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Issue date</Text>
            <Text style={styles.metaValue}>{fmtDate(invoice.issuedAt)}</Text>
          </View>
          {invoice.dueAt && (
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Due date</Text>
              <Text style={styles.metaValue}>{fmtDate(invoice.dueAt)}</Text>
            </View>
          )}
        </View>

        <View style={styles.table}>
          <View style={styles.tableHead}>
            <Text style={[styles.th, styles.colIdx]}>#</Text>
            <Text style={[styles.th, styles.colDesc]}>Description</Text>
            <Text style={[styles.th, styles.colQty]}>Qty</Text>
            <Text style={[styles.th, styles.colRate]}>Rate</Text>
            <Text style={[styles.th, styles.colAmt]}>Amount</Text>
          </View>
          {invoice.items.map((it, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={styles.colIdx}>{idx + 1}</Text>
              <Text style={styles.colDesc}>{it.description}</Text>
              <Text style={styles.colQty}>
                {it.quantity} {it.unit}
              </Text>
              <Text style={styles.colRate}>{fmtMoney(it.unitPriceCents)}</Text>
              <Text style={styles.colAmt}>{fmtMoney(it.subtotalCents)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalsRow}>
            <Text style={{ color: MUTED }}>Subtotal</Text>
            <Text>{fmtMoney(invoice.subtotalCents)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={{ color: MUTED }}>VAT</Text>
            <Text>{fmtMoney(invoice.vatCents)}</Text>
          </View>
          <View style={styles.totalsFinal}>
            <Text>Total</Text>
            <Text>€{fmtMoney(invoice.totalCents)}</Text>
          </View>
        </View>

        <Text style={styles.inWords}>
          In words: {centsToWords(invoice.totalCents)}
        </Text>

        {invoice.notes && (
          <View style={{ marginTop: 14 }}>
            <Text style={styles.colLabel}>Notes</Text>
            <Text style={{ fontSize: 9 }}>{invoice.notes}</Text>
          </View>
        )}

        <View style={styles.footer}>
          <View style={styles.footerCol}>
            <Text style={styles.footerLabel}>Payment</Text>
            {company.iban && (
              <Text style={styles.footerValue}>IBAN {company.iban}</Text>
            )}
            {company.bic && <Text style={styles.footerValue}>BIC {company.bic}</Text>}
          </View>
          <View style={[styles.footerCol, { alignItems: 'flex-end' }]}>
            {company.website && <Text style={styles.footerValue}>{company.website}</Text>}
            <Text style={styles.footerValue}>{company.email}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
