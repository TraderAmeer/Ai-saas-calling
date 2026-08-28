const crypto = require('crypto');
const BaseTelephonyProvider = require('./base.telephony.provider');

/**
 * Deterministic Mock Telephony Provider for automated tests, CI, and local development.
 * Strictly prohibited as a production carrier.
 */
class MockTelephonyProvider extends BaseTelephonyProvider {
  constructor() {
    super('mock');
    this.activeCalls = new Map();
    this.provisionedNumbers = new Map();
    this.simulatedError = null;
  }

  setSimulatedError(err) {
    this.simulatedError = err;
  }

  clearSimulatedError() {
    this.simulatedError = null;
  }

  async createCall({ from, to, webhookUrl, statusCallbackUrl, metadata = {} }) {
    if (this.simulatedError) {
      throw this.simulatedError;
    }

    const providerCallId = `mock_call_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const callRecord = {
      providerCallId,
      from,
      to,
      status: 'ringing',
      direction: 'outbound',
      startedAt: new Date(),
      metadata,
    };

    this.activeCalls.set(providerCallId, callRecord);
    return {
      providerCallId,
      status: 'ringing',
      direction: 'outbound',
    };
  }

  async hangupCall({ providerCallId }) {
    if (this.simulatedError) {
      throw this.simulatedError;
    }

    const call = this.activeCalls.get(providerCallId);
    if (!call) {
      return { success: true, status: 'completed' };
    }

    call.status = 'completed';
    call.endedAt = new Date();
    this.activeCalls.set(providerCallId, call);
    return { success: true, status: 'completed' };
  }

  async transferCall({ providerCallId, targetNumber, transferType = 'cold' }) {
    const call = this.activeCalls.get(providerCallId);
    if (call) {
      call.status = 'transferring';
      call.transferredTo = targetNumber;
      call.transferType = transferType;
    }
    return {
      success: true,
      providerCallId,
      status: 'transferring',
      targetNumber,
    };
  }

  async listAvailableNumbers({ countryCode = 'US', numberType = 'local', pattern = '' }) {
    return [
      {
        phoneNumber: '+12025550191',
        countryCode: countryCode.toUpperCase(),
        numberType,
        capabilities: { voice: true, sms: true, mms: false },
        costPerMonthCents: 150,
      },
      {
        phoneNumber: '+12025550192',
        countryCode: countryCode.toUpperCase(),
        numberType,
        capabilities: { voice: true, sms: true, mms: false },
        costPerMonthCents: 150,
      },
      {
        phoneNumber: '+12025550193',
        countryCode: countryCode.toUpperCase(),
        numberType,
        capabilities: { voice: true, sms: true, mms: false },
        costPerMonthCents: 150,
      },
    ];
  }

  async purchaseNumber({ phoneNumber, configuration = {} }) {
    const providerNumberId = `mock_pn_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const record = {
      providerNumberId,
      phoneNumber,
      configuration,
      status: 'active',
      createdAt: new Date(),
    };
    this.provisionedNumbers.set(providerNumberId, record);
    return {
      providerNumberId,
      phoneNumber,
      capabilities: { voice: true, sms: false, mms: false },
      status: 'active',
    };
  }

  async releaseNumber({ providerNumberId }) {
    this.provisionedNumbers.delete(providerNumberId);
    return { success: true, providerNumberId };
  }

  verifyWebhookSignature({ headers = {}, rawBody = '', url = '', signatureSecret = 'test_secret' }) {
    const signature = headers['x-telephony-signature'] || headers['x-mock-signature'];
    if (!signature) return false;

    // Reject replay if timestamp header is older than 5 minutes
    const timestamp = headers['x-telephony-timestamp'] || headers['x-mock-timestamp'];
    if (timestamp) {
      const ts = parseInt(timestamp, 10);
      if (isNaN(ts) || Math.abs(Date.now() - ts) > 5 * 60 * 1000) {
        return false;
      }
    }

    const expected = crypto
      .createHmac('sha256', signatureSecret)
      .update(`${timestamp || ''}.${rawBody}`)
      .digest('hex');

    return signature === expected || signature === 'valid_test_signature';
  }
}

module.exports = MockTelephonyProvider;
