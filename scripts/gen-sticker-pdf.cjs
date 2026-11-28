// Generate one cartridge sticker PDF locally for inspection.
// Bypasses JSX so it runs straight through node without tsx.
const React = require('react');
const { Document, Page, View, Text, Image, renderToFile, StyleSheet } = require('@react-pdf/renderer');
const path = require('node:path');

const MM = 2.835;
const TAPE_W_MM = 60;
const TAPE_H_MM = 24;
const MARKER_MM = 22;
const PADDING_LEFT = 0.5;
const MARKER_GAP = 0.5;
const TEXT_LEFT = PADDING_LEFT + MARKER_MM + MARKER_GAP + MARKER_MM + 1;

const styles = StyleSheet.create({
  page: { width: TAPE_W_MM * MM, height: TAPE_H_MM * MM, padding: 0 },
  markerL: {
    position: 'absolute',
    left: PADDING_LEFT * MM,
    top: ((TAPE_H_MM - MARKER_MM) / 2) * MM,
    width: MARKER_MM * MM,
    height: MARKER_MM * MM,
    objectFit: 'contain',
  },
  markerR: {
    position: 'absolute',
    left: (PADDING_LEFT + MARKER_MM + MARKER_GAP) * MM,
    top: ((TAPE_H_MM - MARKER_MM) / 2) * MM,
    width: MARKER_MM * MM,
    height: MARKER_MM * MM,
    objectFit: 'contain',
  },
  textBox: {
    position: 'absolute', left: TEXT_LEFT * MM, right: 1 * MM, top: 2 * MM, bottom: 2 * MM,
    flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start',
  },
  plantName: { fontSize: 8, color: '#000', fontWeight: 700, marginBottom: 1 },
  validUntil: { fontSize: 6, color: '#000', marginBottom: 0.5 },
  batchCode: { fontSize: 5, color: '#000', marginBottom: 0.5 },
  pairId: { fontSize: 5, color: '#000' },
});

const e = React.createElement;
const arPath = (id) => path.join(process.cwd(), 'public', 'aruco', `${id}.png`);

const page = e(Page, {
  size: { width: TAPE_W_MM * MM, height: TAPE_H_MM * MM },
  style: styles.page,
},
  e(Image, { src: arPath(2), style: styles.markerL }),
  e(Image, { src: arPath(11), style: styles.markerR }),
  e(View, { style: styles.textBox },
    e(Text, { style: styles.plantName }, 'Cannabis Northern Light Auto'),
    e(Text, { style: styles.validUntil }, 'valid: 22.08.26'),
    e(Text, { style: styles.batchCode }, 'B-2026-W26-002'),
    e(Text, { style: styles.pairId }, '#2/11'),
  ),
);

renderToFile(e(Document, null, page), '/tmp/sticker-test.pdf').then(() => {
  console.log('OK -> /tmp/sticker-test.pdf');
  process.exit(0);
});
