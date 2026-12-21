function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface MatchedProvider {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  contact_email: string | null;
  is_founding: boolean;
  is_verified: boolean;
  is_featured: boolean;
  state_code: string | null;
}

export async function sendResendEmail(
  resendKey: string,
  to: string,
  subject: string,
  html: string,
) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${resendKey}`,
    },
    body: JSON.stringify({
      from: 'CyberBench <notifications@viso.group>',
      to,
      subject,
      html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Email service rejected notification (${response.status})`);
}

export async function sendMatchEmails(
  resendKey: string,
  buyer: {
    name: string;
    email: string;
    company: string | null;
    stateCode: string;
    budget: string | null;
    need: string;
    categoryName: string;
  },
  matched: MatchedProvider[],
  sendEmail = sendResendEmail,
) {
  const safeNeed = escapeHtml(buyer.need).replace(/\n/g, '<br>');
  const safeName = escapeHtml(buyer.name);
  const safeEmail = escapeHtml(buyer.email);
  const safeCompany = buyer.company ? escapeHtml(buyer.company) : null;
  const safeBudget = buyer.budget ? escapeHtml(buyer.budget) : null;
  const safeCategory = escapeHtml(buyer.categoryName);
  const safeState = escapeHtml(buyer.stateCode);

  const providerNotifications: Record<string, 'accepted' | 'failed' | 'missing_email'> = {};
  let buyerNotification: 'accepted' | 'failed' = 'failed';
  let adminNotification: 'accepted' | 'failed' = 'failed';

  // Notify each matched provider
  for (const provider of matched) {
    if (!provider.contact_email) {
      providerNotifications[provider.id] = 'missing_email';
      continue;
    }
    try {
      await sendEmail(
        resendKey,
        provider.contact_email,
        `New matched lead from CyberBench — ${safeCategory}`,
        `
          <h2>You have a new matched lead from CyberBench</h2>
          <p>A buyer looking for <strong>${safeCategory}</strong> services has been matched with your company.</p>
          <hr>
          <p><strong>Buyer Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          ${safeCompany ? `<p><strong>Company:</strong> ${safeCompany}</p>` : ''}
          <p><strong>State:</strong> ${safeState}</p>
          ${safeBudget ? `<p><strong>Budget:</strong> ${safeBudget}</p>` : ''}
          <p><strong>What they need:</strong></p>
          <p>${safeNeed}</p>
          <hr>
          <p style="color:#888;font-size:12px;">You received this because you are listed on CyberBench as a provider in the ${safeCategory} category. Reply directly to ${safeEmail} to connect.</p>
        `,
      );
      providerNotifications[provider.id] = 'accepted';
    } catch (err) {
      providerNotifications[provider.id] = 'failed';
      console.error(`Failed to notify provider ${provider.slug}:`, err);
    }
  }

  const acceptedCount = Object.values(providerNotifications).filter((status) => status === 'accepted').length;
  // Confirmation to buyer
  const providerListHtml = matched
    .map(
      (p) =>
        `<li><strong>${escapeHtml(p.name)}</strong>${p.description ? ` — ${escapeHtml(p.description).substring(0, 120)}...` : ''}<br><a href="https://cyberbench.net/providers/${escapeHtml(p.slug)}">View profile →</a></li>`,
    )
    .join('');

  try {
    await sendEmail(
      resendKey,
      buyer.email,
      `Your CyberBench match results — ${buyer.categoryName}`,
      `
        <h2>Your CyberBench request has been received</h2>
        <p>Hi ${safeName},</p>
        <p>Thanks for using CyberBench. Based on your request for <strong>${safeCategory}</strong> services, we found these potential provider matches:</p>
        <ul style="line-height:2">${providerListHtml || '<li>No claimed providers currently match this request. Your request has been saved for review.</li>'}</ul>
        <p>${acceptedCount} provider notification${acceptedCount !== 1 ? 's' : ''} accepted by our email service. Acceptance does not confirm delivery or guarantee a provider response. ${acceptedCount < matched.length ? 'Some introductions need follow-up; your request is saved.' : ''}</p>
        <p>You can also browse the full directory at <a href="https://cyberbench.net/providers">cyberbench.net/providers</a>.</p>
        <p style="color:#888;font-size:12px;">CyberBench — The Trusted Cybersecurity Directory</p>
      `,
    );
    buyerNotification = 'accepted';
  } catch (err) {
    console.error('Failed to send buyer confirmation:', err);
  }

  // Admin notification
  const adminEmail = process.env.ADMIN_EMAILS || 'jwilson@viso.group';
  try {
    await sendEmail(
      resendKey,
      adminEmail,
      `New Get Matched request — ${buyer.categoryName}`,
      `
        <h2>New Get Matched Request</h2>
        <p><strong>Buyer:</strong> ${safeName} (${safeEmail})</p>
        ${safeCompany ? `<p><strong>Company:</strong> ${safeCompany}</p>` : ''}
        <p><strong>Service:</strong> ${safeCategory}</p>
        <p><strong>State:</strong> ${safeState}</p>
        ${safeBudget ? `<p><strong>Budget:</strong> ${safeBudget}</p>` : ''}
        <p><strong>Need:</strong></p>
        <p>${safeNeed}</p>
        <hr>
        <p><strong>Matched providers (${matched.length}):</strong></p>
        <ul>${matched.map((p) => `<li>${escapeHtml(p.name)} (${p.slug})</li>`).join('')}</ul>
        <p><strong>Notification status:</strong> ${escapeHtml(JSON.stringify(providerNotifications))}</p>
        <p><a href="https://cyberbench.net/admin">Review in Admin Panel →</a></p>
      `,
    );
    adminNotification = 'accepted';
  } catch (err) {
    console.error('Failed to send admin notification:', err);
  }
  return { providerNotifications, buyerNotification, adminNotification };
}
