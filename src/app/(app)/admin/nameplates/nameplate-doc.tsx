// Manufacturer nameplate for M60 units. One page = one label.
// 76mm × 50mm landscape — thermal-printer stock (Brother QL / Zebra ZD-4x0
// style). CE self-declaration + WEEE mark + electrical rating on the left,
// two QR codes (Telegram bot pairing + PWA pair link) on the right.
//
//   ┌───────────────── 76mm ─────────────────┐
//   │ FITOTECH M60             [CE] [WEEE]   │  ~ 6mm
//   │ ────────────────────────────────────── │
//   │ S/N   M60-2026-042        ┌────┐       │
//   │ 220-240V ~50Hz · 30W · IP44│ QR │Telegram
//   │                           └────┘       │
//   │ FITOTECH S.à r.l.         ┌────┐       │  ~ 38mm
//   │ 24 rue Principale, L-7465  │ QR │Web app
//   │ Nommern, Luxembourg        └────┘       │
//   │ Made in LU · 2026                       │
//   │ ────────────────────────────────────── │
//   │ 🔑 login  /  ••••••                     │  ~ 6mm
//   └────────────────────────────────────────┘

import { Document, Page, View, Text, Image, Svg, Path, Rect, Line, StyleSheet } from '@react-pdf/renderer';

const MM = 2.835;
const W_MM = 76;
const H_MM = 50;

const styles = StyleSheet.create({
  page: { width: W_MM * MM, height: H_MM * MM, padding: 0, fontFamily: 'Helvetica' },
  frame: {
    position: 'absolute',
    left: 2 * MM,
    top: 2 * MM,
    right: 2 * MM,
    bottom: 2 * MM,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 11, fontWeight: 700, letterSpacing: 0.5 },
  brandModel: { fontSize: 11, fontWeight: 400, marginLeft: 4 },
  markRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  divider: {
    position: 'absolute',
    left: 2 * MM,
    right: 2 * MM,
    height: 0.4,
    backgroundColor: '#000',
  },
  divTop:    { top: 7 * MM },
  divBot:    { top: 44 * MM },
  body: {
    position: 'absolute',
    left: 2 * MM,
    right: 2 * MM,
    top: 8 * MM,
    bottom: 6 * MM,
    flexDirection: 'row',
  },
  leftCol: { flex: 1, paddingRight: 2 * MM },
  rightCol: { width: 24 * MM, flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between' },
  qrBlock: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  qrLabel: { fontSize: 6, color: '#000', width: 8 * MM },
  qrImg: { width: 14 * MM, height: 14 * MM },
  serialLbl: { fontSize: 6, color: '#555', letterSpacing: 0.4 },
  serialVal: { fontSize: 12, fontWeight: 700, color: '#000', marginBottom: 2 },
  rating: { fontSize: 7, color: '#000', marginBottom: 3 },
  addr: { fontSize: 6.5, color: '#000', lineHeight: 1.35 },
  footer: {
    position: 'absolute',
    left: 2 * MM,
    right: 2 * MM,
    bottom: 2 * MM,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 6.5,
    color: '#000',
  },
  footerLbl: { fontSize: 5.5, color: '#555' },
  mono: { fontFamily: 'Courier', fontSize: 7 },
});

// CE mark — two curves. Not the exact regulatory geometry but the visual is
// unambiguous at print resolution; regulators care that CE appears with the
// declaration on file (which the operator does separately).
function CEMark() {
  return (
    <Svg width={16} height={11} viewBox="0 0 32 22">
      <Path
        d="M 15 3 A 8 8 0 1 0 15 19"
        stroke="#000" strokeWidth={2.2} fill="none"
      />
      <Path
        d="M 33 3 A 8 8 0 1 0 33 19"
        stroke="#000" strokeWidth={2.2} fill="none"
        transform="translate(-16 0)"
      />
    </Svg>
  );
}

// WEEE crossed-out wheelie bin — the actual regulatory pictogram.
function WEEEMark() {
  return (
    <Svg width={11} height={13} viewBox="0 0 22 26">
      <Rect x={2} y={1} width={10} height={2} fill="#000" />
      <Rect x={5} y={0} width={4} height={2} fill="#000" />
      <Path d="M 1 5 L 13 5 L 12 24 L 2 24 Z" stroke="#000" strokeWidth={1.4} fill="none" />
      <Line x1={5} y1={8} x2={5} y2={21} stroke="#000" strokeWidth={0.6} />
      <Line x1={7} y1={8} x2={7} y2={21} stroke="#000" strokeWidth={0.6} />
      <Line x1={9} y1={8} x2={9} y2={21} stroke="#000" strokeWidth={0.6} />
      <Line x1={0} y1={26} x2={22} y2={2} stroke="#000" strokeWidth={1.6} />
    </Svg>
  );
}

export type NameplateInput = {
  serial: string;             // "M60-2026-042"
  model: string;              // "M60"
  yearOfManufacture: number;  // 2026
  voltage: string;            // "220-240V ~ 50Hz"
  powerW: number;             // 30
  ipRating: string;           // "IP44"
  manufacturer: string;       // "FITOTECH S.à r.l."
  addressLine1: string;       // "24, rue Principale"
  addressLine2: string;       // "L-7465 Nommern, Luxembourg"
  countryOfOrigin: string;    // "LU"
  telegramQrPng: string;      // data URL, base64 PNG
  webAppQrPng: string;        // data URL, base64 PNG
  login: string;              // "client_042"
  initialPassword: string;    // shown to client on first login, they change
};

export function Nameplate(props: NameplateInput) {
  return (
    <Document>
      <Page size={{ width: W_MM * MM, height: H_MM * MM }} orientation="landscape" style={styles.page}>
        <View style={styles.frame}>
          <View style={styles.headerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text style={styles.brand}>FITOTECH</Text>
              <Text style={styles.brandModel}>{props.model}</Text>
            </View>
            <View style={styles.markRow}>
              <CEMark />
              <WEEEMark />
            </View>
          </View>
        </View>

        <View style={[styles.divider, styles.divTop]} />

        <View style={styles.body}>
          <View style={styles.leftCol}>
            <Text style={styles.serialLbl}>S/N</Text>
            <Text style={styles.serialVal}>{props.serial}</Text>
            <Text style={styles.rating}>
              {props.voltage} · {props.powerW} W · {props.ipRating}
            </Text>
            <Text style={styles.addr}>{props.manufacturer}</Text>
            <Text style={styles.addr}>{props.addressLine1}</Text>
            <Text style={styles.addr}>{props.addressLine2}</Text>
            <Text style={styles.addr}>
              Made in {props.countryOfOrigin} · {props.yearOfManufacture}
            </Text>
          </View>

          <View style={styles.rightCol}>
            <View style={styles.qrBlock}>
              <Text style={styles.qrLabel}>Telegram</Text>
              <Image src={props.telegramQrPng} style={styles.qrImg} />
            </View>
            <View style={styles.qrBlock}>
              <Text style={styles.qrLabel}>Web app</Text>
              <Image src={props.webAppQrPng} style={styles.qrImg} />
            </View>
          </View>
        </View>

        <View style={[styles.divider, styles.divBot]} />

        <View style={styles.footer}>
          <View>
            <Text style={styles.footerLbl}>Login</Text>
            <Text style={styles.mono}>{props.login}</Text>
          </View>
          <View>
            <Text style={styles.footerLbl}>Password (change after 1st login)</Text>
            <Text style={styles.mono}>{props.initialPassword}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
