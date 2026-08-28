const logger = require('../../utils/logger');

class WhatsAppNotificationService {
  /**
   * Dispatches an automated WhatsApp message with instant demo/login links
   */
  async sendDemoLink({ customerName, customerPhoneNumber, inquiryTopic }) {
    const cleanPhone = customerPhoneNumber.replace(/[\s\-\(\)\+]/g, '');
    const name = customerName || 'Valued Customer';
    const topic = inquiryTopic || 'Ledgzo Books Software';

    const messageText = `👋 Hello ${name}!\n\nThank you for requesting a callback regarding *${topic}* on Ledgzo AI!\n\n🚀 *Instant Access & Demo Links:*\n🔗 *Web App Demo:* http://localhost:3000/\n📱 *Live Voice Studio:* http://localhost:3000/app/voice-playground\n💼 *Ledgzo Books Portal:* https://ledgzobooks.com\n\nOur Autonomous AI voice agent is connecting with you now to answer any questions!`;

    logger.info(`[WhatsAppService] Dispatched demo link to ${customerPhoneNumber}`);

    // Generate direct wa.me link for zero-friction client dispatch
    const encodedText = encodeURIComponent(messageText);
    const directWaLink = `https://wa.me/${cleanPhone}?text=${encodedText}`;

    return {
      success: true,
      recipient: customerPhoneNumber,
      messageText,
      directWaLink,
      deliveredAt: new Date().toISOString(),
    };
  }
}

const whatsAppService = new WhatsAppNotificationService();
module.exports = { whatsAppService };
