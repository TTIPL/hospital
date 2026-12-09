function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d]/g, '')
}

export async function sendAppointmentBookedMessage({ doctor, patient, date, time }) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
  const missingConfiguration = [
    !phoneNumberId && 'WHATSAPP_PHONE_NUMBER_ID',
    !accessToken && 'WHATSAPP_ACCESS_TOKEN',
  ].filter(Boolean)
  if (missingConfiguration.length) {
    return { sent: false, reason: `Missing ${missingConfiguration.join(' and ')}` }
  }

  const recipient = normalizePhone(doctor.phone)
  if (!recipient) return { sent: false, reason: 'Doctor phone number is missing' }

  const version = process.env.WHATSAPP_API_VERSION || 'v22.0'
  const templateName = process.env.WHATSAPP_APPOINTMENT_TEMPLATE || 'appointment_booked'
  const languageCode = process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en_US'
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: recipient,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components: [{
          type: 'body',
          parameters: [
            { type: 'text', text: patient },
            { type: 'text', text: date || 'Date not set' },
            { type: 'text', text: time || 'Time not set' },
          ],
        }],
      },
    }),
    signal: AbortSignal.timeout(8000),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    return { sent: false, reason: result.error?.message || 'WhatsApp provider rejected the message' }
  }

  return { sent: true, messageId: result.messages?.[0]?.id || null }
}