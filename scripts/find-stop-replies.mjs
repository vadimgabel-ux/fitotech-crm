// Diagnostic: scan last 7 days of i@fitotech.lu for messages mentioning "stop"/opt-out.
// Uses imapflow only (envelope + raw source) — avoids the mailparser ESM dir-import quirk
// that breaks standalone `node --input-type=module`. Read-only. Also lists how each recent
// inbound was classified by the poller (InboundMessage) so we can see mis-routes.
import { ImapFlow } from 'imapflow';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const user = process.env.IMAP_USER || process.env.SMTP_USER;
const pass = process.env.IMAP_PASS || process.env.SMTP_PASS;

const client = new ImapFlow({ host: process.env.IMAP_HOST || 'imap.gmail.com', port: 993, secure: true, auth: { user, pass }, logger: false, socketTimeout: 30000 });
const out = [];
await client.connect();
const lock = await client.getMailboxLock('INBOX');
try {
  const since = new Date(Date.now() - 7 * 86400000);
  const uids = (await client.search({ since }, { uid: true })) || [];
  for await (const m of client.fetch(uids, { uid: true, envelope: true, source: true }, { uid: true })) {
    if (!m.source) continue;
    const raw = m.source.toString('utf8');
    const from = (m.envelope?.from?.[0]?.address || '').toLowerCase().trim();
    const subj = m.envelope?.subject || '';
    const bs = raw.indexOf('\r\n\r\n');
    const body = bs >= 0 ? raw.slice(bs + 4) : raw;
    const hay = (subj + ' ' + body).toLowerCase();
    if (/(^|\W)(stop|unsubscribe)(\W|$)|d[eé]sinscri|d[eé]sabonn|ne plus (me )?(contacter|[eé]crire|recevoir)|retirez[- ]moi|opt[- ]?out/i.test(hay)) {
      const lead = from ? await prisma.lead.findFirst({ where: { email: from }, select: { id: true, venue: true, city: true, status: true, autopilot: true } }) : null;
      const rec = from ? await prisma.inboundMessage.findFirst({ where: { fromAddr: from }, orderBy: { processedAt: 'desc' }, select: { kind: true } }) : null;
      out.push({ from, date: m.envelope?.date, subject: subj, snippet: body.replace(/=\r?\n/g, '').replace(/\s+/g, ' ').trim().slice(0, 220), classifiedAs: rec?.kind ?? null, leadMatch: lead });
    }
  }
} finally {
  lock.release();
  await client.logout().catch(() => {});
}
console.log(JSON.stringify({ stopMessagesFound: out.length, messages: out }, null, 2));
await prisma.$disconnect();
