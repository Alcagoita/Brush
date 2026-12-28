/**
 * KAN-617. The look of the owner's emails: the card approved from the mockup
 * (app icon, title with the brushstroke, details list, one button), as HTML,
 * plus the plain text that travels beside it. Inline styles and tables only,
 * because mail apps ignore the rest; Geist falls back to a system font.
 */

const ICON_URL = 'https://brushaway.app/brand/brush-icon.png';
const STROKE_URL = 'https://brushaway.app/brand/email-stroke.png';
const FONT = "Geist,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

export interface OwnerEmailEnv {
  /** Cloudflare Email Service binding (`send_email`), no fixed recipient. */
  EMAIL?: { send(message: { from: string | { email: string; name: string }; to: string; subject: string; text: string; html?: string }): Promise<unknown> };
  /** The owner's verified destination address. A secret, never in the repo. */
  OWNER_EMAIL?: string;
}

export interface OwnerEmail {
  title: string;
  lead: string;
  /** [label, value] pairs, shown as the details list. */
  rows: [string, string][];
  button: { label: string; url: string };
}

/** Names of towns and steps come from outside: never put them in HTML as they are. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

export function renderHtml(email: OwnerEmail): string {
  const rows = email.rows.map(([label, value], index) => {
    const line = index === email.rows.length - 1 ? '' : 'border-bottom:1px solid #ece9e2;';
    return `<tr><td style="padding:12px 0;${line}color:#8b857a;font-size:14px">${escapeHtml(label)}</td>`
      + `<td align="right" style="padding:12px 0;${line}font-size:14px;font-weight:500;font-variant-numeric:tabular-nums">${escapeHtml(value)}</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<title>${escapeHtml(email.title)}</title></head>`
    + `<body style="margin:0;padding:24px 12px;background:#f4f2ed">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#fdfcfa;border:1px solid #ece9e2;border-radius:16px;font-family:${FONT};color:#1f1c16">`
    + `<tr><td style="padding:22px 22px 0"><img src="${ICON_URL}" width="36" height="36" alt="Brush" style="border-radius:9px;vertical-align:middle">`
    + `<span style="margin-left:10px;font-size:15px;font-weight:600;vertical-align:middle">Brush places</span></td></tr>`
    + `<tr><td style="padding:26px 22px 0"><div style="font-size:26px;font-weight:600;line-height:1.2">${escapeHtml(email.title)}</div>`
    + `<img src="${STROKE_URL}" width="150" alt="" style="display:block;margin:4px 0 12px">`
    + `<div style="font-size:15px;line-height:1.5;color:#8b857a">${escapeHtml(email.lead)}</div></td></tr>`
    + `<tr><td style="padding:12px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>`
    + `<tr><td style="padding:20px 22px 24px"><a href="${escapeHtml(email.button.url)}" style="display:inline-block;background:#1f1c16;color:#fdfcfa;border-radius:12px;padding:12px 20px;font-size:14px;font-weight:600;text-decoration:none">${escapeHtml(email.button.label)}</a></td></tr>`
    + `</table></body></html>`;
}

/** The card (HTML) and its plain text, which stays for mail apps that need it. */
export async function sendOwnerEmail(env: OwnerEmailEnv, subject: string, lines: string[], card: OwnerEmail): Promise<boolean> {
  if (!env.EMAIL || !env.OWNER_EMAIL) return false;
  try {
    await env.EMAIL.send({
      from: { email: 'places@brushaway.app', name: 'Brush places' },
      to: env.OWNER_EMAIL,
      subject,
      text: [...lines, '', card.button.url].join('\n'),
      html: renderHtml(card),
    });
    return true;
  } catch (error) {
    console.error('[owner-email] not sent', error);
    return false;
  }
}
