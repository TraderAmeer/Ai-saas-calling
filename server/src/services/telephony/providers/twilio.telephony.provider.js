const crypto = require('crypto');
const BaseTelephonyProvider = require('./base.telephony.provider');

/**
 * Production Twilio Telephony Provider Adapter
 * Handles worldwide PSTN connectivity, TwiML generation, and WebSocket media stream bridging.
 * Note: Does NOT contain any AI / LLM / RAG logic.
 */
class TwilioTelephonyProvider extends BaseTelephonyProvider {
  constructor({ accountSid, authToken } = {}) {
    super('twilio');
    this.accountSid = accountSid || process.env.TWILIO_ACCOUNT_SID;
    this.authToken = authToken || process.env.TWILIO_AUTH_TOKEN;
  }

  hasValidCredentials() {
    return Boolean(this.accountSid && this.authToken);
  }

  async createCall({ from, to, webhookUrl, statusCallbackUrl, metadata = {} }) {
    if (!this.hasValidCredentials()) {
      throw new Error('Twilio credentials not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)');
    }

    // Standard Twilio REST API outbound call dispatch
    const authHeader = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    const params = new URLSearchParams({
      From: from,
      To: to,
      Url: webhookUrl,
      StatusCallback: statusCallbackUrl,
      StatusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Calls.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(`Twilio Call Dispatch Failed (${res.status}): ${errData.message || res.statusText}`);
    }

    const data = await res.json();
    return {
      providerCallId: data.sid,
      status: data.status,
      direction: 'outbound',
    };
  }

  async hangupCall({ providerCallId }) {
    if (!this.hasValidCredentials()) {
      return { success: false, reason: 'unconfigured' };
    }

    const authHeader = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    const params = new URLSearchParams({ Status: 'completed' });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Calls/${providerCallId}.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );

    return { success: res.ok };
  }

  async transferCall({ providerCallId, targetNumber, transferType = 'cold' }) {
    if (!this.hasValidCredentials()) {
      return { success: false, reason: 'unconfigured' };
    }

    const authHeader = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    const twiml = `<Response><Dial>${targetNumber}</Dial></Response>`;
    const params = new URLSearchParams({ Twiml: twiml });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Calls/${providerCallId}.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );

    return { success: res.ok, targetNumber };
  }

  async listAvailableNumbers({ countryCode = 'US', numberType = 'local', pattern = '' }) {
    if (!this.hasValidCredentials()) {
      return [];
    }

    const authHeader = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    const query = new URLSearchParams();
    if (pattern) query.set('Contains', pattern);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/AvailablePhoneNumbers/${countryCode}/${numberType === 'toll_free' ? 'TollFree' : 'Local'}.json?${query.toString()}`,
      {
        headers: { Authorization: `Basic ${authHeader}` },
      }
    );

    if (!res.ok) return [];
    const data = await res.json();
    return (data.available_phone_numbers || []).map((num) => ({
      phoneNumber: num.phone_number,
      countryCode: num.iso_country,
      numberType,
      capabilities: {
        voice: Boolean(num.capabilities?.voice),
        sms: Boolean(num.capabilities?.sms),
        mms: Boolean(num.capabilities?.mms),
      },
    }));
  }

  async purchaseNumber({ phoneNumber, configuration = {} }) {
    if (!this.hasValidCredentials()) {
      throw new Error('Twilio credentials not configured');
    }

    const authHeader = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    const params = new URLSearchParams({
      PhoneNumber: phoneNumber,
      VoiceUrl: configuration.inboundWebhookUrl || '',
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/IncomingPhoneNumbers.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Failed to purchase number: ${err.message || res.statusText}`);
    }

    const data = await res.json();
    return {
      providerNumberId: data.sid,
      phoneNumber: data.phone_number,
      capabilities: {
        voice: Boolean(data.capabilities?.voice),
        sms: Boolean(data.capabilities?.sms),
        mms: Boolean(data.capabilities?.mms),
      },
      status: 'active',
    };
  }

  async releaseNumber({ providerNumberId }) {
    if (!this.hasValidCredentials()) {
      return { success: false };
    }

    const authHeader = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/IncomingPhoneNumbers/${providerNumberId}.json`,
      {
        method: 'DELETE',
        headers: { Authorization: `Basic ${authHeader}` },
      }
    );

    return { success: res.ok, providerNumberId };
  }

  verifyWebhookSignature({ headers = {}, rawBody = '', url = '', signatureSecret }) {
    const signature = headers['x-twilio-signature'];
    const authToken = signatureSecret || this.authToken;
    if (!signature || !authToken || !url) return false;

    // Twilio signature verification algorithm
    let dataToSign = url;
    if (typeof rawBody === 'object' && rawBody !== null) {
      const sortedKeys = Object.keys(rawBody).sort();
      for (const key of sortedKeys) {
        dataToSign += `${key}${rawBody[key]}`;
      }
    }

    const expected = crypto
      .createHmac('sha1', authToken)
      .update(Buffer.from(dataToSign, 'utf-8'))
      .digest('base64');

    return signature === expected;
  }
}

module.exports = TwilioTelephonyProvider;
