import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  QrCode,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Wifi,
} from 'lucide-react';

import { buttonClass } from '../../../components/ui';
import { stripTrackers } from '../lib/trackers';
import type { ParsedPayload, PayloadKind, WarningKind } from '../lib/parse';
import { prettyFormat } from '../lib/parse';
import {
  bookLinks,
  canShare,
  contactAsVCard,
  downloadText,
  eventAsIcs,
  field,
  mailHref,
  mapsUrl,
  productLinks,
  shareText,
  smsHref,
  telHref,
  webSearchUrl,
} from '../lib/actions';

/** Warnings that should stop someone before they tap a link. */
const SEVERE: WarningKind[] = ['punycode', 'mixedScript', 'credentials', 'executable', 'ipHost'];

export function kindLabel(t: any, kind: PayloadKind): string {
  const labels: Record<PayloadKind, string> = {
    url: t.kindUrl,
    wifi: t.kindWifi,
    vcard: t.kindContact,
    mecard: t.kindContact,
    email: t.kindEmail,
    sms: t.kindSms,
    tel: t.kindTel,
    geo: t.kindGeo,
    event: t.kindEvent,
    product: t.kindProduct,
    isbn: t.kindIsbn,
    text: t.kindText,
  };
  return labels[kind];
}

function fieldLabel(t: any, key: string): string {
  return t[key] || key;
}

function warningLabel(t: any, w: WarningKind): string {
  const key = `warn${w.charAt(0).toUpperCase()}${w.slice(1)}`;
  return t[key];
}

/** Renders the WiFi string as a QR again, so a friend can join by pointing their phone at the screen. */
function WifiQr({ data, label }: { data: string; label: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    import('qr-code-styling').then(({ default: QRCodeStyling }) => {
      if (cancelled || !ref.current) return;
      ref.current.innerHTML = '';
      new QRCodeStyling({
        width: 220,
        height: 220,
        type: 'svg',
        data,
        margin: 8,
        qrOptions: { errorCorrectionLevel: 'M' },
        dotsOptions: { color: '#000000', type: 'square' },
        backgroundOptions: { color: '#ffffff' },
      }).append(ref.current);
    });
    return () => {
      cancelled = true;
    };
  }, [data]);
  return <div ref={ref} role="img" aria-label={label} className="w-[220px] h-[220px] mx-auto rounded-ui-lg overflow-hidden bg-white" />;
}

interface Props {
  t: any;
  payload: ParsedPayload;
}

export function ResultView({ t, payload }: Props) {
  const [copied, setCopied] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [showWifiQr, setShowWifiQr] = useState(false);

  useEffect(() => {
    setReveal(false);
    setShowWifiQr(false);
  }, [payload]);

  const severity = useMemo(() => {
    if (payload.warnings.length === 0) return 'clean' as const;
    return payload.warnings.some(w => SEVERE.includes(w)) ? ('severe' as const) : ('caution' as const);
  }, [payload]);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(c => (c === key ? null : c)), 1600);
    } catch {
      /* the value is on screen anyway */
    }
  };

  const primary = buttonClass('primary', 'md', 'flex-1 min-w-fit');
  const secondary = buttonClass('secondary', 'md', 'flex-1 min-w-fit');

  const CopyIcon = ({ k }: { k: string }) =>
    copied === k ? <Check className="w-4 h-4 text-ui-success" /> : <Copy className="w-4 h-4" />;

  const k = payload.kind;
  const isContact = k === 'vcard' || k === 'mecard';
  const ssid = field(payload, 'fieldSsid');
  const password = field(payload, 'fieldPassword');
  const code = field(payload, 'fieldGtin') || field(payload, 'fieldIsbn');
  const badCheck = field(payload, 'fieldCheck') === 'invalid';

  const clean = k === 'url' && payload.href ? stripTrackers(payload.href) : null;

  // Fields already shown in a dedicated block are not repeated in the list.
  const listed = payload.fields.filter(f => {
    if (k === 'url') return false;
    if (k === 'wifi') return f.key !== 'fieldSsid' && f.key !== 'fieldPassword';
    if (k === 'product' || k === 'isbn') return false;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Type + format */}
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="text-[15px] font-semibold text-ui-text">{kindLabel(t, k)}</h3>
        {payload.format && <span className="text-[13px] text-ui-subtle">{prettyFormat(payload.format)}</span>}
      </div>

      {/* Safety (links and open networks) */}
      {(k === 'url' || payload.warnings.length > 0) && (
        <div
          className={`flex items-start gap-3 rounded-ui-lg px-4 py-3.5 ${
            severity === 'severe'
              ? 'bg-ui-danger/12'
              : severity === 'caution'
                ? 'bg-ui-warning/12'
                : 'bg-ui-success/12'
          }`}
        >
          {severity === 'clean' ? (
            <ShieldCheck className="w-5 h-5 text-ui-success shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className={`w-5 h-5 shrink-0 mt-0.5 ${severity === 'severe' ? 'text-ui-danger' : 'text-ui-warning'}`} />
          )}
          <div className="min-w-0 space-y-1">
            <p className={`text-sm font-semibold ${severity === 'severe' ? 'text-ui-danger' : severity === 'caution' ? 'text-ui-warning' : 'text-ui-success'}`}>
              {severity === 'severe'
                ? t.verdictSevere
                : severity === 'caution'
                  ? t.verdictCaution
                  : t.verdictClean}
            </p>
            {payload.warnings.length > 0 ? (
              <ul className="space-y-1 list-disc pl-4">
                {payload.warnings.map(w => (
                  <li key={w} className="text-[13px] text-ui-text leading-snug">
                    {warningLabel(t, w)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ui-muted leading-snug">
                {t.verdictCleanHint}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------- link */}
      {k === 'url' && payload.href && (
        <div className="space-y-3">
          <div>
            <p className="text-[13px] text-ui-subtle mb-1.5">{fieldLabel(t, 'fieldHost')}</p>
            <p className="text-xl font-semibold text-ui-text break-all">{payload.host}</p>
          </div>
          <div>
            <p className="text-[13px] text-ui-subtle mb-1.5">{t.destinationLabel}</p>
            <p className="text-sm text-ui-text font-mono break-all bg-ui-fill rounded-ui px-3.5 py-3 leading-relaxed">{payload.href}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={payload.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={
                severity === 'severe'
                  ? buttonClass('danger', 'md', 'flex-1 min-w-fit')
                  : primary
              }
            >
              <ExternalLink className="w-4 h-4" />
              {severity === 'severe' ? t.openAnywayBtn : t.openBtn}
            </a>
            <button onClick={() => copy(payload.href!, 'href')} className={secondary}>
              <CopyIcon k="href" />
              {t.copyBtn}
            </button>
            {clean && (
              <button onClick={() => copy(clean, 'clean')} className={secondary}>
                <CopyIcon k="clean" />
                {t.copyClean}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------- wifi */}
      {k === 'wifi' && (
        <div className="space-y-3">
          <div className="rounded-ui-lg bg-ui-fill p-4 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-ui bg-acc/12 flex items-center justify-center text-acc-text shrink-0">
                <Wifi className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] text-ui-subtle">{fieldLabel(t, 'fieldSsid')}</p>
                <p className="text-lg font-semibold text-ui-text break-all">{ssid || '—'}</p>
              </div>
              <button onClick={() => copy(ssid, 'ssid')} className="ml-auto p-2.5 rounded-ui hover:bg-ui-fill-strong text-ui-text cursor-pointer" aria-label={t.copyBtn}>
                <CopyIcon k="ssid" />
              </button>
            </div>
            {password && (
              <div>
                <p className="text-[13px] text-ui-subtle mb-1.5">{fieldLabel(t, 'fieldPassword')}</p>
                <div className="flex items-center gap-2">
                  <p className="flex-1 min-w-0 text-lg font-mono text-ui-text break-all bg-ui-sunken rounded-ui px-3.5 py-2.5">
                    {reveal ? password : '•'.repeat(Math.min(12, password.length))}
                  </p>
                  <button
                    onClick={() => setReveal(v => !v)}
                    className="p-3 rounded-ui bg-ui-fill hover:bg-ui-fill-strong text-ui-text cursor-pointer"
                    aria-label={reveal ? t.hideBtn : t.showBtn}
                  >
                    {reveal ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {password && (
              <button onClick={() => copy(password, 'pass')} className={primary}>
                <CopyIcon k="pass" />
                {t.copyPasswordBtn}
              </button>
            )}
            <button onClick={() => setShowWifiQr(v => !v)} className={secondary}>
              <QrCode className="w-4 h-4" />
              {t.shareWifiBtn}
            </button>
          </div>
          {showWifiQr && (
            <div className="rounded-ui-lg bg-ui-fill p-4 space-y-2 text-center">
              <WifiQr data={payload.raw} label={`${t.kindWifi}: ${ssid}`} />
              <p className="text-xs text-ui-muted leading-snug">{t.shareWifiHint}</p>
            </div>
          )}
          <p className="text-xs text-ui-subtle leading-snug">{t.wifiJoinHint}</p>
        </div>
      )}

      {/* ------------------------------------------------ product / book */}
      {(k === 'product' || k === 'isbn') && (
        <div className="space-y-3">
          <div className="rounded-ui-lg bg-ui-fill p-4 flex items-center gap-3">
            <span className="w-11 h-11 rounded-ui bg-acc/12 flex items-center justify-center text-acc-text shrink-0">
              {k === 'isbn' ? <BookOpen className="w-5 h-5" /> : <ShoppingCart className="w-5 h-5" />}
            </span>
            <p className="text-2xl font-semibold font-mono text-ui-text break-all">{code}</p>
            <button onClick={() => copy(code, 'code')} className="ml-auto p-2.5 rounded-ui hover:bg-ui-fill-strong text-ui-text cursor-pointer" aria-label={t.copyBtn}>
              <CopyIcon k="code" />
            </button>
          </div>
          {badCheck && (
            <p className="text-xs text-ui-warning font-medium">{t.badCheckDigit}</p>
          )}
          <div className="flex flex-wrap gap-2.5">
            {(k === 'isbn' ? bookLinks(code) : productLinks(code)).map((link, i) => (
              <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer nofollow" className={i === 0 ? primary : secondary}>
                <Search className="w-4 h-4" />
                {t.searchOnBtn.replace('{site}', link.label)}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* -------------------------------------------------- plain text */}
      {k === 'text' && (
        <div className="space-y-3">
          <p className="text-base text-ui-text whitespace-pre-wrap break-words bg-ui-fill rounded-ui-lg px-4 py-3.5 max-h-72 overflow-auto leading-relaxed">
            {payload.raw}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button onClick={() => copy(payload.raw, 'text')} className={primary}>
              <CopyIcon k="text" />
              {t.copyTextBtn}
            </button>
            <a href={webSearchUrl(payload.raw.slice(0, 300))} target="_blank" rel="noopener noreferrer nofollow" className={secondary}>
              <Search className="w-4 h-4" />
              {t.searchWebBtn}
            </a>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ field list */}
      {listed.length > 0 && (
        <div className="space-y-2">
          {listed.map((f, i) => {
            if (f.key === 'fieldCheck') return null;
            const hidden = f.secret && !reveal;
            const key = `${f.key}-${i}`;
            return (
              <div key={key} className="flex items-start gap-3 rounded-ui bg-ui-fill px-3.5 py-3">
                <span className="text-[13px] text-ui-subtle w-24 shrink-0 pt-0.5">{fieldLabel(t, f.key)}</span>
                <span className={`flex-1 min-w-0 text-sm text-ui-text break-words whitespace-pre-wrap ${f.mono ? 'font-mono' : 'font-medium'}`}>
                  {hidden ? '••••••••' : f.value === 'yes' ? t.yes : f.value}
                </span>
                <button onClick={() => copy(f.value, key)} aria-label={t.copyBtn} className="text-ui-subtle hover:text-ui-text p-1 cursor-pointer shrink-0">
                  <CopyIcon k={key} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* ------------------------------------------- per-kind actions */}
      {(isContact || k === 'event' || k === 'geo' || k === 'tel' || k === 'sms' || k === 'email') && (
        <div className="flex flex-wrap gap-2.5">
          {isContact && (
            <button onClick={() => downloadText(contactAsVCard(payload), 'contact.vcf', 'text/vcard;charset=utf-8')} className={primary}>
              <Download className="w-4 h-4" />
              {t.saveContactBtn}
            </button>
          )}
          {k === 'event' && (
            <button onClick={() => downloadText(eventAsIcs(payload), 'event.ics', 'text/calendar;charset=utf-8')} className={primary}>
              <Calendar className="w-4 h-4" />
              {t.addCalendarBtn}
            </button>
          )}
          {k === 'geo' && mapsUrl(payload) && (
            <a href={mapsUrl(payload)!} target="_blank" rel="noopener noreferrer nofollow" className={primary}>
              <MapPin className="w-4 h-4" />
              {t.openMapBtn}
            </a>
          )}
          {(k === 'tel' || isContact) && telHref(payload) && (
            <a href={telHref(payload)!} className={k === 'tel' ? primary : secondary}>
              <Phone className="w-4 h-4" />
              {t.callBtn}
            </a>
          )}
          {k === 'sms' && smsHref(payload) && (
            <a href={smsHref(payload)!} className={primary}>
              <MessageSquare className="w-4 h-4" />
              {t.sendSmsBtn}
            </a>
          )}
          {(k === 'email' || isContact) && mailHref(payload) && (
            <a href={mailHref(payload)!} className={k === 'email' ? primary : secondary}>
              <Mail className="w-4 h-4" />
              {t.writeEmailBtn}
            </a>
          )}
        </div>
      )}

      {/* ------------------------------------------------------- raw */}
      <details className="group rounded-ui-lg bg-ui-fill">
        <summary className="flex items-center justify-between gap-2 px-4 py-3 cursor-pointer list-none text-[13px] text-ui-subtle [&::-webkit-details-marker]:hidden">
          {t.rawLabel}
          <span className="text-acc-text text-lg leading-none transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="px-4 pb-4 space-y-2">
          <pre className="text-xs text-ui-text font-mono bg-ui-sunken rounded-ui px-3.5 py-3 max-h-56 overflow-auto whitespace-pre-wrap break-all">{payload.raw}</pre>
          <div className="flex gap-2">
            <button onClick={() => copy(payload.raw, 'raw')} className="flex items-center gap-1.5 px-3 py-2 rounded-ui-sm bg-ui-fill hover:bg-ui-fill-strong text-xs font-medium text-ui-text cursor-pointer">
              <CopyIcon k="raw" />
              {t.copyBtn}
            </button>
            {canShare() && (
              <button onClick={() => shareText(payload.href || payload.raw)} className="flex items-center gap-1.5 px-3 py-2 rounded-ui-sm bg-ui-fill hover:bg-ui-fill-strong text-xs font-medium text-ui-text cursor-pointer">
                <Share2 className="w-4 h-4" />
                {t.shareBtn}
              </button>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
