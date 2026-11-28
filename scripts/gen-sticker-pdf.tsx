import React from 'react';
import { renderToFile } from '@react-pdf/renderer';
import path from 'node:path';
import { StickerTape } from '../src/app/(app)/admin/cartridges/batch/[id]/stickers.pdf/pdf-doc';
// silence unused-React warning under tsx CJS — keeps the global so JSX classic runtime resolves
void React;

const pub = path.join(process.cwd(), 'public', 'aruco');
const c = {
  arucoIdL: 2,
  arucoIdR: 11,
  fileL: path.join(pub, '2.png'),
  fileR: path.join(pub, '11.png'),
  plantName: 'Cannabis Northern Light Auto',
  expiresAt: new Date('2026-08-22'),
  batchCode: 'B-2026-W26-002',
};

renderToFile(StickerTape({ cartridges: [c] }), path.join(process.cwd(), '..', '..', 'tmp', 'sticker-test.pdf')).then(() => {
  console.log('OK → /tmp/sticker-test.pdf');
});
