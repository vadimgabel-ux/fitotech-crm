// Inbound email processing for the outreach campaign.
// Reads i@fitotech.lu over IMAP (reusing the SMTP app-password — Gmail app passwords
// work for IMAP too) and classifies each message as a delivery bounce, an opt-out
// ("stop"), a genuine human reply, or unrelated inbox mail.
//
// IMAP creds default to the SMTP ones; override with IMAP_* if ever needed.
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

export type MailSource = 'INBOX' | 'SPAM';

export type InboundMsg = {
  messageId: string;      // RFC Message-ID (falls back to a synthetic uid-based id)
  fromAddr: string;       // lowercased sender address
  subject: string;
  text: string;           // plaintext body (best-effort)
  raw: string;            // full raw source (used for DSN parsing)
  source: MailSource;     // which mailbox it came from (INBOX vs the Spam folder)
};

export type Classification =
  | { type: 'BOUNCE_HARD'; rcpt: string | null }
  | { type: 'BOUNCE_SOFT'; rcpt: string | null }
  | { type: 'AUTO_REPLY' }
  | { type: 'HUMAN'; isStop: boolean; snippet: string };

function imapConfig() {
  const host = process.env.IMAP_HOST || 'imap.gmail.com';
  const port = Number(process.env.IMAP_PORT || '993');
  const user = process.env.IMAP_USER || process.env.SMTP_USER;
  const pass = process.env.IMAP_PASS || process.env.SMTP_PASS;
  if (!user || !pass) {
    throw new Error('IMAP not configured — need IMAP_USER/IMAP_PASS or SMTP_USER/SMTP_PASS');
  }
  return { host, port, user, pass };
}

// Read the given mailbox for messages received since `since`, append to `out`.
// Never changes \Seen flags. When `cap > 0`, only the newest `cap` UIDs are fetched
// (spam folders can be large; we don't need to re-scan the whole thing every run).
async function fetchMailbox(
  client: ImapFlow,
  path: string,
  since: Date,
  source: MailSource,
  cap: number,
  out: InboundMsg[],
): Promise<void> {
  const lock = await client.getMailboxLock(path);
  try {
    let uids = (await client.search({ since }, { uid: true })) || [];
    if (cap > 0 && uids.length > cap) uids = uids.slice(-cap); // newest `cap` (UIDs ascend)
    if (!uids.length) return;
    for await (const m of client.fetch(uids, { uid: true, source: true }, { uid: true })) {
      const raw = m.source ? m.source.toString('utf8') : '';
      if (!raw) continue;
      let parsed;
      try {
        parsed = await simpleParser(m.source!);
      } catch {
        continue;
      }
      const fromAddr = (parsed.from?.value?.[0]?.address || '').toLowerCase().trim();
      const messageId = (parsed.messageId || `uid-${m.uid}@local`).trim();
      out.push({
        messageId,
        fromAddr,
        subject: parsed.subject || '',
        text: parsed.text || '',
        raw,
        source,
      });
    }
  } finally {
    lock.release();
  }
}

// Locate the Spam/Junk mailbox by its IMAP special-use flag (\Junk), with name
// fallbacks for Gmail. Returns null if it can't be found (then we just skip spam).
async function findSpamPath(client: ImapFlow): Promise<string | null> {
  try {
    const boxes = await client.list();
    const junk = boxes.find(
      (b) =>
        b.specialUse === '\\Junk' ||
        /^(\[Gmail\]\/Spam|\[Google Mail\]\/Spam|Spam|Junk|Junk E-mail)$/i.test(b.path),
    );
    return junk?.path || null;
  } catch {
    return null;
  }
}

// Fetch recent mail from INBOX and (optionally) the Spam folder. INBOX is always
// scanned in full for the window; Spam is capped to the newest `spamCap` messages.
// Does NOT change \Seen flags. Mailboxes are scanned sequentially (one lock at a time).
export async function fetchRecentMail(
  sinceDays = 3,
  opts: { includeSpam?: boolean; spamCap?: number } = {},
): Promise<InboundMsg[]> {
  const { host, port, user, pass } = imapConfig();
  const client = new ImapFlow({
    host,
    port,
    secure: true,
    auth: { user, pass },
    logger: false,
    socketTimeout: 30000,
  });
  const out: InboundMsg[] = [];
  await client.connect();
  try {
    const since = new Date(Date.now() - sinceDays * 86400000);
    await fetchMailbox(client, 'INBOX', since, 'INBOX', 0, out);
    if (opts.includeSpam) {
      const spamPath = await findSpamPath(client);
      if (spamPath) {
        await fetchMailbox(client, spamPath, since, 'SPAM', opts.spamCap ?? 80, out);
      }
    }
  } finally {
    await client.logout().catch(() => {});
  }
  return out;
}

// Back-compat: INBOX-only fetch. Prefer fetchRecentMail for new callers.
export async function fetchRecentInbox(sinceDays = 3): Promise<InboundMsg[]> {
  return fetchRecentMail(sinceDays, { includeSpam: false });
}

const STOP_RE =
  /(^|\W)(stop|unsubscribe)(\W|$)|d[eé]sinscri|d[eé]sabonn|ne plus (me )?(contacter|[eé]crire|recevoir)|retirez[- ]moi|remove me|take me off|opt[- ]?out/i;

export function classifyInbound(m: InboundMsg): Classification {
  const isDaemon = /mailer-daemon@|postmaster@|no-?reply@.*(google|gmail)/i.test(m.fromAddr);
  const head = m.raw.slice(0, 6000);
  const isReport =
    /content-type:\s*multipart\/report/i.test(head) ||
    /report-type=delivery-status/i.test(head) ||
    /message\/delivery-status/i.test(head);

  if (isDaemon || isReport) {
    const statusDigit = m.raw.match(/Status:\s*([245])\.\d+\.\d+/i)?.[1] || '';
    const rcpt =
      m.raw.match(/Final-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+?)>?\s/i)?.[1] ||
      m.raw.match(/Original-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+?)>?\s/i)?.[1] ||
      null;
    const cleanRcpt = rcpt ? rcpt.toLowerCase().replace(/[>,.;]+$/, '') : null;
    // 4.x.x = temporary (soft). 5.x.x or unknown-from-daemon = permanent (hard).
    return statusDigit === '4'
      ? { type: 'BOUNCE_SOFT', rcpt: cleanRcpt }
      : { type: 'BOUNCE_HARD', rcpt: cleanRcpt };
  }

  // Auto-responders / vacation replies / "we received your message" acknowledgements.
  // These must NOT stop the campaign — the recipient hasn't actually engaged. Detect via
  // RFC 3834 / common vendor headers and localized subject prefixes, then take no action.
  const isAutoHeader =
    /^auto-submitted:\s*auto-(replied|generated|notified)/im.test(head) ||
    /^x-auto(reply|respond|-response-suppress|generated)/im.test(head) ||
    /^precedence:\s*(auto_reply|auto-reply|bulk|junk|list)/im.test(head) ||
    /^x-autoreply:\s*yes/im.test(head);
  const isAutoSubject =
    /(r[eé]ponse automatique|automatic reply|auto(matic)?[-\s]?reply|out of office|out-of-office|abwesenheit|absence du bureau|je suis absent|away from (my|the) (office|desk)|accus[eé] de r[eé]ception|nous avons bien re[cç]u)/i.test(
      m.subject,
    );
  if (isAutoHeader || isAutoSubject) {
    return { type: 'AUTO_REPLY' };
  }

  // Human mail: inspect only the top of the body (before any quoted original)
  // so a "stop" inside a forwarded thread doesn't trigger a false opt-out.
  const body = m.text || '';
  const firstPart = body
    .split(/\n>|\nle .+ a [eé]crit\s*:|\non .+ wrote:|\n-{2,} ?forwarded|\n_{5,}/i)[0]
    .slice(0, 800);
  return { type: 'HUMAN', isStop: STOP_RE.test(firstPart), snippet: firstPart.replace(/\s+/g, ' ').trim().slice(0, 200) };
}
