import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'read';

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');
    const authHeader = { Authorization: `Bearer ${accessToken}` };

    // === READ: fetch latest inbox messages ===
    if (action === 'read') {
      const maxResults = Math.min(body.max_results || 10, 20);
      const query = body.query || 'in:inbox';

      const listRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(query)}&maxResults=${maxResults}`,
        { headers: authHeader }
      );
      if (!listRes.ok) {
        const err = await listRes.text();
        return Response.json({ error: 'Gmail list failed', details: err }, { status: 502 });
      }
      const listData = await listRes.json();
      const messageIds = listData.messages || [];

      // Fetch full content for each message (parallel)
      const messages = await Promise.all(
        messageIds.slice(0, maxResults).map(async (m) => {
          try {
            const msgRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
              { headers: authHeader }
            );
            if (!msgRes.ok) return null;
            const msg = await msgRes.json();
            const headers = msg.payload?.headers || [];
            const getHeader = (name) => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';
            const snippet = msg.snippet || '';
            return {
              id: msg.id,
              from: getHeader('From'),
              subject: getHeader('Subject'),
              date: getHeader('Date'),
              snippet: snippet.substring(0, 200),
            };
          } catch { return null; }
        })
      );

      const cleanMessages = messages.filter(Boolean);

      await base44.asServiceRole.entities.AuditLog.create({
        action: 'gmail_read',
        category: 'External',
        description: `ATLAS read ${cleanMessages.length} inbox messages`,
        brain: 'ATLAS',
        approved: true,
        risk_level: 'Low',
      });

      return Response.json({ success: true, messages: cleanMessages, count: cleanMessages.length });
    }

    // === SEND: send an email ===
    if (action === 'send') {
      const { to, subject, body: emailBody } = body;
      if (!to || !subject || !emailBody) {
        return Response.json({ error: 'Missing to, subject, or body' }, { status: 400 });
      }

      // Build RFC 2822 message using basic encoding
      const lines = [
        `To: ${to}`,
        `Subject: ${subject}`,
        'Content-Type: text/plain; charset=utf-8',
        'MIME-Version: 1.0',
        '',
        emailBody,
      ];
      const rawMessage = lines.join('\r\n');
      const encoded = btoa(unescape(encodeURIComponent(rawMessage)));

      const sendRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: { ...authHeader, 'Content-Type': 'application/json' },
          body: JSON.stringify({ raw: encoded }),
        }
      );

      if (!sendRes.ok) {
        const err = await sendRes.text();
        return Response.json({ error: 'Gmail send failed', details: err }, { status: 502 });
      }

      const sendData = await sendRes.json();

      await base44.asServiceRole.entities.AuditLog.create({
        action: 'gmail_send',
        category: 'External',
        description: `ATLAS sent email to ${to}: "${subject}"`,
        brain: 'ATLAS',
        approved: true,
        risk_level: 'Medium',
      });

      return Response.json({ success: true, message_id: sendData.id, to, subject });
    }

    return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});