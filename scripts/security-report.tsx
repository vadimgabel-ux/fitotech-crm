import React from 'react';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Document, Page, Text, View, Image, StyleSheet, pdf } from '@react-pdf/renderer';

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
const LOGO = loadLogo();

const BRAND = '#16a34a';
const ACCENT = '#10b981';
const TEXT = '#111111';
const MUTED = '#666666';
const BORDER = '#e5e5e5';
const BG_SOFT = '#f0fdf4';

const s = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    fontSize: 9.5,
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
  h1: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: TEXT, lineHeight: 1.1, marginBottom: 4 },
  subtitle: { fontSize: 10, color: MUTED, lineHeight: 1.2 },
  meta: { fontSize: 9, color: MUTED, textAlign: 'right' },

  h2: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    marginTop: 20,
    marginBottom: 8,
    color: TEXT,
  },
  h3: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    marginTop: 12,
    marginBottom: 4,
    color: TEXT,
  },

  p: { marginBottom: 6 },
  li: { flexDirection: 'row', marginBottom: 3 },
  liDot: { width: 10, color: BRAND },
  liText: { flex: 1 },

  card: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: BRAND,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },

  pill: {
    backgroundColor: BG_SOFT,
    color: BRAND,
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    padding: 3,
    paddingHorizontal: 6,
    borderRadius: 10,
  },

  tableHead: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: TEXT,
    paddingBottom: 4,
    marginBottom: 4,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingVertical: 5,
    alignItems: 'flex-start',
  },
  th: { fontFamily: 'Helvetica-Bold', fontSize: 9, color: MUTED, textTransform: 'uppercase' },
  td: { fontSize: 9.5 },
  colLeft: { flex: 0.35, paddingRight: 8 },
  colRight: { flex: 0.65 },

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

  logoImg: { width: 36, height: 36, objectFit: 'contain' },
});

type Row = { label: string; value: string };

function Table({ rows }: { rows: Row[] }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={s.tableHead}>
        <Text style={[s.th, s.colLeft]}>Component / Control</Text>
        <Text style={[s.th, s.colRight]}>How it is protected</Text>
      </View>
      {rows.map((r, i) => (
        <View key={i} style={s.tableRow}>
          <Text style={[s.td, s.colLeft, { fontFamily: 'Helvetica-Bold' }]}>{r.label}</Text>
          <Text style={[s.td, s.colRight]}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={s.li}>
      <Text style={s.liDot}>•</Text>
      <Text style={s.liText}>{children}</Text>
    </View>
  );
}

function Report() {
  const today = new Date().toLocaleDateString('en-GB', {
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
              <Text style={s.h1}>Security Report</Text>
              <Text style={s.subtitle}>Fitotech CRM — crm.fitotech.lu</Text>
            </View>
          </View>
          <View>
            <Text style={s.meta}>Prepared: {today}</Text>
            <Text style={s.meta}>Hosting: Hetzner Cloud CX23 (Helsinki)</Text>
            <Text style={s.meta}>Stack: Next.js 15.5, PostgreSQL 16, Docker</Text>
          </View>
        </View>

        {/* Executive summary */}
        <Text style={s.h2}>Executive summary</Text>
        <Text style={s.p}>
          On 20 April 2026, at 02:58 UTC, an external attacker exploited CVE-2025-29927 (a
          middleware bypass in Next.js 15.1.3 via Server Actions) to obtain remote code execution
          inside the CRM container on our Hetzner Cloud server. The attacker deployed a Monero
          miner (xmrig) and an internet-scanning botnet component (scanner_linux) that probed
          third-party Elasticsearch endpoints. The activity was detected via an abuse notification
          forwarded by Hetzner within hours, and fully contained the same day. Database, SSH, the
          public website (fitotech.lu), and email (i@fitotech.lu) were not impacted. This report
          documents the incident, the controls currently in place, and the remaining areas for
          further hardening.
        </Text>

        {/* Incident */}
        <Text style={s.h2}>Incident timeline and resolution</Text>
        <View style={s.card}>
          <Text style={s.cardTitle}>Timeline</Text>
          <Bullet>
            02:58 UTC — initial exploitation via POST / from 213.55.85.179
            (User-Agent: Go-http-client/1.1). Context indicates exploitation of
            CVE-2025-29927 abused through Server Actions.
          </Bullet>
          <Bullet>
            03:00–07:30 UTC — xmrig miner and scanner_linux downloaded and executed inside the
            CRM container. Scanner probed port 9200 (Elasticsearch) on multiple third-party IPs.
          </Bullet>
          <Bullet>
            ~08:00 UTC — abuse notification from Skhron network received via Hetzner.
          </Bullet>
          <Bullet>
            ~08:45 UTC — scanner processes terminated, CRM container killed, forensic logs
            preserved at /root/incident-2026-04-20/.
          </Bullet>
          <Bullet>
            ~10:30 UTC — hardened rebuild deployed: Next.js upgraded to 15.5.15 (CVE patched),
            nodemailer to 7.0.13 (SMTP command-injection CVEs patched), container now runs as
            non-root user with dropped Linux capabilities and resource limits. fail2ban installed
            for SSH.
          </Bullet>
        </View>

        <Text style={s.h3}>Confirmed scope of compromise</Text>
        <Bullet>Attacker had access only inside the CRM application container.</Bullet>
        <Bullet>
          PostgreSQL database was not modified (invoice count, harvest records, users, clients
          all match pre-incident state).
        </Bullet>
        <Bullet>SSH was not compromised (key-only authentication, no new users or keys).</Bullet>
        <Bullet>No lateral movement to the site container or host OS detected.</Bullet>
        <Bullet>No exfiltration of DB contents observed in available logs.</Bullet>

        <Text style={s.h2}>Application layer</Text>
        <Table
          rows={[
            {
              label: 'Next.js 15.5.15',
              value:
                'Patched version of CVE-2025-29927 (middleware bypass via Server Actions). x-middleware-subrequest header is no longer honoured.',
            },
            {
              label: 'nodemailer 7.0.13',
              value:
                'Forced through npm overrides. Closes HIGH SMTP command injection and email-misdelivery advisories that affected 6.x.',
            },
            {
              label: 'Auth.js v5 + JWT',
              value:
                'Credentials provider (email + password). Cookies: HttpOnly, Secure, SameSite=Lax. Passwords hashed with bcrypt (10 rounds).',
            },
            {
              label: 'Server action authorization',
              value:
                'Every server action calls requireUser() or requireAdmin() before any side-effect. Admin-only routes guarded in edge middleware.',
            },
            {
              label: 'Role separation',
              value:
                'MANAGER role has no access to financial aggregates, CSV export, products/clients catalog management or user administration.',
            },
            {
              label: 'Residual npm audit findings',
              value:
                '2 moderate + 2 low false positives from transitive @auth/core. Not reachable from our code paths (we do not use the Email provider; Transport name is from env, not user input).',
            },
          ]}
        />
        <View style={s.footer} fixed>
          <Text>Fitotech SARL · LU35080657</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        <View style={s.accent} />
        <Text style={s.h2}>Container and runtime</Text>
        <Table
          rows={[
            {
              label: 'Non-root user',
              value:
                'Container process runs as uid 1001 / gid 1001. Removes root-level file-system access even after in-container RCE.',
            },
            {
              label: 'cap_drop: ALL',
              value:
                'All Linux capabilities dropped. Container cannot open raw sockets, mount filesystems, change file ownership, or bind low ports.',
            },
            {
              label: 'no-new-privileges',
              value:
                'Disables privilege escalation via setuid/setgid binaries or capabilities gain.',
            },
            {
              label: 'Resource limits',
              value: 'CRM: 1.5 vCPU / 1 GB RAM. DB: 1 vCPU / 512 MB RAM. Mining is uneconomical and DoS absorption is finite.',
            },
            {
              label: 'tmpfs /tmp',
              value:
                'Ephemeral in-memory /tmp. Malicious binaries dropped there do not survive restart.',
            },
            {
              label: 'Separate DB container',
              value:
                'PostgreSQL exposed only on the internal Docker network. Not reachable from the public internet.',
            },
            {
              label: 'Image rebuild',
              value:
                'Post-incident image rebuilt from source. No attacker-dropped artefacts in the running image.',
            },
          ]}
        />

        <Text style={s.h2}>Network</Text>
        <Table
          rows={[
            {
              label: 'Public ingress',
              value:
                'Only TCP 80, 443 (nginx), and 22 (SSH). PostgreSQL 5432 and CRM 3000 are internal to the Docker network.',
            },
            {
              label: 'TLS',
              value:
                'Let\'s Encrypt certificate for crm.fitotech.lu, TLS 1.2/1.3 only. HSTS with max-age=31536000 and includeSubDomains. Certbot auto-renews every 12 hours.',
            },
            {
              label: 'Security response headers',
              value:
                'X-Frame-Options: SAMEORIGIN · X-Content-Type-Options: nosniff · Referrer-Policy: strict-origin-when-cross-origin · Strict-Transport-Security.',
            },
            {
              label: 'Outbound SMTP',
              value:
                'Gmail SMTP via port 587 (STARTTLS). Hetzner Cloud blocks outbound 25/465 by default, reducing spam-relay risk even if a container is compromised.',
            },
          ]}
        />

        <Text style={s.h2}>SSH and host access</Text>
        <Table
          rows={[
            {
              label: 'Key-only authentication',
              value:
                'Password authentication disabled. Only the fitotech_key SSH private key can log in as root.',
            },
            {
              label: 'fail2ban',
              value:
                'sshd jail active. 5 failed attempts → 10-minute ban. Within the first hour after installation, 8 scanning IPs were auto-banned.',
            },
            {
              label: 'Optional: Hetzner Cloud Firewall',
              value:
                'Can be configured to restrict SSH (port 22) to specific source IPs. Not currently enforced; recommended for further hardening.',
            },
          ]}
        />

        <Text style={s.h2}>Data and secrets</Text>
        <Table
          rows={[
            {
              label: 'Daily backups',
              value:
                'pg_dump + gzip run daily at 04:15 UTC via cron. 7-day rolling retention in /opt/backups/. Older backups auto-pruned.',
            },
            {
              label: 'Secrets',
              value:
                'AUTH_SECRET, DB_PASSWORD, SMTP_PASS stored in /opt/fitotech-crm/.env with mode 600 (root-only). Database password is a random 16-byte hex string.',
            },
            {
              label: 'Data retention',
              value:
                'Invoices kept indefinitely (Luxembourg bookkeeping requirement). Harvest records kept for operational analytics.',
            },
            {
              label: 'Backup storage',
              value:
                'Currently on the same server. Off-site copy (Hetzner Storage Box or object storage) is recommended for disaster recovery.',
            },
          ]}
        />
        <View style={s.footer} fixed>
          <Text>Fitotech SARL · LU35080657</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        <View style={s.accent} />
        <Text style={s.h2}>Monitoring, logging, and response</Text>
        <Bullet>
          nginx access and error logs retained via Docker logging driver. Searchable by date /
          source IP.
        </Bullet>
        <Bullet>
          CRM application logs (stdout/stderr) captured via Docker. Recent attack evidence archived
          at /root/incident-2026-04-20/.
        </Bullet>
        <Bullet>
          Hetzner forwards abuse complaints from remote networks, which provides an early warning
          channel for outbound-traffic anomalies.
        </Bullet>
        <Bullet>
          No active intrusion-detection agent yet installed; future consideration.
        </Bullet>

        <Text style={s.h2}>Outstanding recommendations</Text>
        <View style={s.card}>
          <Text style={s.cardTitle}>Next steps (in order of priority)</Text>
          <Bullet>
            Off-site backup: nightly sync of /opt/backups to a Hetzner Storage Box or object
            storage bucket to survive full server loss.
          </Bullet>
          <Bullet>
            Hetzner Cloud Firewall: restrict SSH (port 22) to known administrator IPs.
          </Bullet>
          <Bullet>
            Uptime and latency monitoring with external service (Uptime Kuma / UptimeRobot) —
            alerts if CRM or site becomes unreachable.
          </Bullet>
          <Bullet>
            Weekly automated `npm audit` run with email alerts for newly disclosed CVEs.
          </Bullet>
          <Bullet>
            Consider upgrading Node.js / Next.js minor versions on a scheduled cadence (e.g.
            monthly) instead of ad-hoc.
          </Bullet>
          <Bullet>
            Optional: egress allow-listing for the CRM container (block all outbound except to the
            DB, Gmail SMTP and Let\'s Encrypt endpoints) — closes the residual scanner-style
            abuse vector.
          </Bullet>
        </View>

        <Text style={s.h2}>Summary for the security reviewer</Text>
        <Text style={s.p}>
          The incident root cause was a known Next.js framework vulnerability patched upstream on a
          release line that we were one minor version behind on. All actively exploitable issues
          identified during investigation (Next.js CVE-2025-29927 and nodemailer SMTP command
          injection) are now patched. Defence-in-depth was added at the container level so that
          any future application-layer RCE no longer grants root, outbound scanner activity is
          still detectable by third-party abuse reports, and cryptocurrency mining is resource
          starved. Database and user credentials remain intact. Backups, role separation, and
          transport security are in place. The remaining opportunities are primarily operational
          (off-site backups, ingress ACL on SSH, automated vulnerability scanning) rather than
          application-code issues.
        </Text>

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
  const stream = (await pdf(<Report />).toBuffer()) as unknown as NodeJS.ReadableStream;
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
