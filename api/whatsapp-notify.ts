import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  body?: { to?: string; message?: string } | string;
  method?: string;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => VercelResponse;
}

function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let payload: { to?: string; message?: string } = {};
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid JSON body' });
  }

  const to = normalizePhone(payload.to || '');
  const message = String(payload.message || '').trim();

  if (!to || !message) {
    return res.status(400).json({ ok: false, error: 'Both "to" and "message" are required' });
  }

  // 1. Primary: CallMeBot (free, zero Meta Business setup)
  const callMeBotKey = process.env.CALLMEBOT_API_KEY;
  if (callMeBotKey) {
    try {
      const encodedMsg = encodeURIComponent(message);
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        to
      )}&text=${encodedMsg}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const cmbRes = await fetch(url);
      const bodyText = await cmbRes.text();
      if (!cmbRes.ok || /error|invalid|not allowed/i.test(bodyText)) {
        return res.status(502).json({
          ok: false,
          configured: true,
          provider: 'callmebot',
          error: bodyText.replace(/<[^>]+>/g, '').trim().slice(0, 200) || 'CallMeBot API error',
        });
      }
      return res.status(200).json({ ok: true, configured: true, provider: 'callmebot' });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        configured: true,
        provider: 'callmebot',
        error: err instanceof Error ? err.message : 'CallMeBot network error',
      });
    }
  }

  // 2. Fallback: Meta WhatsApp Business Cloud API
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    return res.status(200).json({
      ok: false,
      configured: false,
      error:
        'WhatsApp API key missing. Set CALLMEBOT_API_KEY in Vercel Environment Variables (free via CallMeBot).',
    });
  }

  try {
    const metaRes = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: message },
      }),
    });

    const data = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok) {
      return res.status(metaRes.status).json({
        ok: false,
        configured: true,
        provider: 'meta',
        error: data?.error?.message || 'WhatsApp API request failed',
      });
    }

    return res.status(200).json({ ok: true, configured: true, provider: 'meta', data });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      configured: true,
      provider: 'meta',
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
}
