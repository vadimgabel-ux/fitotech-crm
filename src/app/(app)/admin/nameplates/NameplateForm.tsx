'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';

const YEAR = new Date().getFullYear();

// Charset excludes look-alikes (0/O, 1/I/l) — reduces support calls when the
// client mistypes from a printed label.
const PASS_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

function genPassword(len = 10): string {
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < len; i++) out += PASS_ALPHABET[buf[i] % PASS_ALPHABET.length];
  return out;
}

function pad3(n: number): string { return n.toString().padStart(3, '0'); }

export function NameplateForm({ botUsername }: { botUsername: string }) {
  const [seq, setSeq] = useState(1);
  const [inviteToken, setInviteToken] = useState('');
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState(() => genPassword());
  const [powerW, setPowerW] = useState(30);
  const [ip, setIp] = useState('IP44');
  const [voltage, setVoltage] = useState('220-240V ~ 50Hz');
  const [mfr, setMfr] = useState('FITOTECH S.à r.l.');
  const [addr1, setAddr1] = useState('24, rue Principale');
  const [addr2, setAddr2] = useState('L-7465 Nommern, Luxembourg');
  const [origin, setOrigin] = useState('LU');

  const serial = `M60-${YEAR}-${pad3(seq)}`;
  const autoLogin = `m60_${YEAR}_${pad3(seq)}`;
  const effectiveLogin = login.trim() || autoLogin;

  const tgUrl = useMemo(() => {
    const token = inviteToken.trim();
    return token ? `https://t.me/${botUsername}?start=${encodeURIComponent(token)}` : '';
  }, [botUsername, inviteToken]);

  const webUrl = useMemo(() => {
    const token = inviteToken.trim();
    const base = 'https://app.fitotech.lu/pair';
    return token ? `${base}?device=${encodeURIComponent(serial)}&token=${encodeURIComponent(token)}` : '';
  }, [inviteToken, serial]);

  const canPreview = !!inviteToken.trim() && !!pass.trim();

  const previewHref = useMemo(() => {
    if (!canPreview) return '';
    const qs = new URLSearchParams({
      serial,
      model: 'M60',
      year: String(YEAR),
      voltage,
      powerW: String(powerW),
      ip,
      mfr, addr1, addr2, origin,
      tgUrl,
      webUrl,
      login: effectiveLogin,
      pass,
    });
    return `/admin/nameplates/preview.pdf?${qs.toString()}`;
  }, [canPreview, serial, voltage, powerW, ip, mfr, addr1, addr2, origin, tgUrl, webUrl, effectiveLogin, pass]);

  const field = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500';
  const lbl   = 'block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1';

  return (
    <div className="grid gap-6">
      <section>
        <div className="text-sm font-semibold text-gray-700 mb-2">Unit</div>
        <div className="grid sm:grid-cols-[120px_1fr_1fr] gap-3 items-end">
          <label className="block">
            <span className={lbl}>Sequence #</span>
            <input type="number" min={1} max={999} value={seq} onChange={(e) => setSeq(Number.parseInt(e.target.value || '0', 10) || 0)} className={field} />
          </label>
          <label className="block">
            <span className={lbl}>Serial (auto)</span>
            <input value={serial} readOnly className={field + ' bg-gray-50 font-mono'} />
          </label>
          <label className="block">
            <span className={lbl}>Year</span>
            <input value={YEAR} readOnly className={field + ' bg-gray-50'} />
          </label>
        </div>
      </section>

      <section>
        <div className="text-sm font-semibold text-gray-700 mb-2">Ratings</div>
        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <label className="block">
            <span className={lbl}>Voltage</span>
            <input value={voltage} onChange={(e) => setVoltage(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={lbl}>Power (W)</span>
            <input type="number" min={1} max={9999} value={powerW} onChange={(e) => setPowerW(Number.parseInt(e.target.value || '0', 10))} className={field} />
          </label>
          <label className="block">
            <span className={lbl}>IP</span>
            <input value={ip} onChange={(e) => setIp(e.target.value)} className={field} />
          </label>
        </div>
      </section>

      <section>
        <div className="text-sm font-semibold text-gray-700 mb-2">Manufacturer</div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block sm:col-span-2">
            <span className={lbl}>Legal name</span>
            <input value={mfr} onChange={(e) => setMfr(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={lbl}>Street</span>
            <input value={addr1} onChange={(e) => setAddr1(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={lbl}>Postcode + city + country</span>
            <input value={addr2} onChange={(e) => setAddr2(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={lbl}>Country of origin (ISO)</span>
            <input value={origin} onChange={(e) => setOrigin(e.target.value)} className={field} maxLength={3} />
          </label>
        </div>
      </section>

      <section>
        <div className="text-sm font-semibold text-gray-700 mb-2">Pairing + credentials</div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block sm:col-span-2">
            <span className={lbl}>Invite token (from FitoTech dashboard → device → «Generate invite»)</span>
            <input value={inviteToken} onChange={(e) => setInviteToken(e.target.value)} placeholder="12-hex, e.g. a1b2c3d4e5f6" className={field + ' font-mono'} />
            <span className="block text-xs text-gray-500 mt-1">
              Same token feeds both QR codes below. Telegram opens the bot with <code>?start=</code>; web opens the pair-and-login page.
            </span>
          </label>
          <label className="block">
            <span className={lbl}>Client login</span>
            <input value={login} onChange={(e) => setLogin(e.target.value)} placeholder={autoLogin} className={field + ' font-mono'} />
          </label>
          <label className="block">
            <span className={lbl}>Initial password</span>
            <div className="flex gap-2">
              <input value={pass} onChange={(e) => setPass(e.target.value)} className={field + ' font-mono'} />
              <button type="button" onClick={() => setPass(genPassword())} className="rounded-lg border border-gray-300 px-3 text-xs font-semibold text-gray-600 hover:bg-gray-50">↻</button>
            </div>
            <span className="block text-xs text-gray-500 mt-1">Client is asked to change on first login.</span>
          </label>
        </div>
        {tgUrl && (
          <div className="mt-3 text-xs text-gray-500 font-mono break-all">
            <div>🔗 TG: {tgUrl}</div>
            <div>🔗 Web: {webUrl}</div>
          </div>
        )}
      </section>

      <div className="flex items-center gap-3 pt-2 border-t border-gray-200">
        {canPreview ? (
          <a href={previewHref} target="_blank" rel="noreferrer">
            <Button size="md">📄 Preview PDF ({serial})</Button>
          </a>
        ) : (
          <Button size="md" disabled>Enter invite token to enable Preview</Button>
        )}
        <span className="text-xs text-gray-500">Opens in a new tab · ⌘P to print on 76×50 mm label stock</span>
      </div>
    </div>
  );
}
