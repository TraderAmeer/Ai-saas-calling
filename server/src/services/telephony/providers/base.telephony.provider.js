/**
 * Base abstract class for Worldwide PSTN / Telephony Providers
 * All third-party providers (Twilio, Telnyx, Generic SIP) must implement this interface.
 * The provider layer ONLY handles telephony, media streaming, and call control.
 * It NEVER performs AI / LLM / RAG intelligence.
 */
class BaseTelephonyProvider {
  constructor(name) {
    if (this.constructor === BaseTelephonyProvider) {
      throw new Error('BaseTelephonyProvider cannot be instantiated directly.');
    }
    this.name = name;
  }

  /**
   * Initiates an outbound PSTN call
   */
  async createCall({ from, to, webhookUrl, statusCallbackUrl, metadata }) {
    throw new Error(`createCall() not implemented for provider ${this.name}`);
  }

  /**
   * Terminates an active call
   */
  async hangupCall({ providerCallId }) {
    throw new Error(`hangupCall() not implemented for provider ${this.name}`);
  }

  /**
   * Transfers an active call to a new destination (cold or warm transfer)
   */
  async transferCall({ providerCallId, targetNumber, transferType }) {
    throw new Error(`transferCall() not implemented for provider ${this.name}`);
  }

  /**
   * Searches available phone numbers for provisioning
   */
  async listAvailableNumbers({ countryCode, numberType, pattern }) {
    throw new Error(`listAvailableNumbers() not implemented for provider ${this.name}`);
  }

  /**
   * Provisions/purchases a phone number
   */
  async purchaseNumber({ phoneNumber, configuration }) {
    throw new Error(`purchaseNumber() not implemented for provider ${this.name}`);
  }

  /**
   * Releases a previously provisioned phone number
   */
  async releaseNumber({ providerNumberId }) {
    throw new Error(`releaseNumber() not implemented for provider ${this.name}`);
  }

  /**
   * Verifies incoming webhook cryptographic signature
   */
  verifyWebhookSignature({ headers, rawBody, url, signatureSecret }) {
    throw new Error(`verifyWebhookSignature() not implemented for provider ${this.name}`);
  }
}

module.exports = BaseTelephonyProvider;
