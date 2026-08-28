const dns = require('dns').promises;
const net = require('net');
const AppError = require('../../../utils/AppError');
const logger = require('../../../utils/logger');

/**
 * Hardened SSRF Guard
 * Protects against DNS rebinding, private networks, cloud metadata, loopbacks, alternative IP formats, and redirect bypasses.
 */

// Blocked CIDR subnet ranges
const BLOCKED_IPV4_RANGES = [
  { prefix: '0.0.0.0', mask: 8 },        // Current network
  { prefix: '10.0.0.0', mask: 8 },       // RFC1918 Private
  { prefix: '100.64.0.0', mask: 10 },    // Carrier Grade NAT
  { prefix: '127.0.0.0', mask: 8 },      // Loopback
  { prefix: '169.254.0.0', mask: 16 },   // Link-local / Cloud Metadata (169.254.169.254)
  { prefix: '172.16.0.0', mask: 12 },    // RFC1918 Private
  { prefix: '192.0.0.0', mask: 24 },     // IETF Protocol Assignments
  { prefix: '192.0.2.0', mask: 24 },     // TEST-NET-1
  { prefix: '192.168.0.0', mask: 16 },   // RFC1918 Private
  { prefix: '198.18.0.0', mask: 15 },    // Benchmark Testing
  { prefix: '198.51.100.0', mask: 24 },  // TEST-NET-2
  { prefix: '203.0.113.0', mask: 24 },   // TEST-NET-3
  { prefix: '224.0.0.0', mask: 4 },      // Multicast
  { prefix: '240.0.0.0', mask: 4 },      // Reserved
  { prefix: '255.255.255.255', mask: 32 }, // Broadcast
];

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'instance-data',
  '169.254.169.254',
]);

/**
 * Converts IPv4 string to integer
 */
const ipToNumber = (ip) => {
  return ip
    .split('.')
    .reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
};

/**
 * Checks if IPv4 address falls within a given CIDR prefix/mask
 */
const isIpInCidr = (ip, prefix, mask) => {
  const ipNum = ipToNumber(ip);
  const prefixNum = ipToNumber(prefix);
  const maskNum = mask === 0 ? 0 : (~0 << (32 - mask)) >>> 0;
  return (ipNum & maskNum) === (prefixNum & maskNum);
};

/**
 * Detects whether an IP string is private, loopback, link-local, or cloud metadata
 */
const isBlockedIp = (ip) => {
  const ipType = net.isIP(ip);
  if (ipType === 0) return true; // Invalid IP format

  if (ipType === 4) {
    // Exact metadata check
    if (ip === '169.254.169.254') return true;

    for (const range of BLOCKED_IPV4_RANGES) {
      if (isIpInCidr(ip, range.prefix, range.mask)) {
        return true;
      }
    }
    return false;
  }

  if (ipType === 6) {
    const norm = ip.toLowerCase();
    // IPv6 Loopback
    if (norm === '::1' || norm === '0:0:0:0:0:0:0:1' || norm === '::') return true;
    // IPv6 Link-local / Unique Local (fe80::, fc00::, fd00::)
    if (norm.startsWith('fe80:') || norm.startsWith('fc00:') || norm.startsWith('fd00:') || norm.startsWith('fd00:ec2:')) {
      return true;
    }
    // IPv4-mapped IPv6 (::ffff:127.0.0.1)
    if (norm.startsWith('::ffff:')) {
      const v4Part = norm.slice(7);
      return isBlockedIp(v4Part);
    }
    return false;
  }

  return true;
};

/**
 * Detects alternative IP representations like decimal numbers, hex or octals
 */
const isAlternativeIpFormat = (hostname) => {
  // Pure integer (decimal IP e.g. 2130706433)
  if (/^\d+$/.test(hostname)) return true;
  // Hex representation (0x7f000001 or 0x7f.0x0.0x0.0x1)
  if (/^0x[0-9a-fA-F]+/i.test(hostname) || hostname.includes('0x')) return true;
  // Octal representation (0177.0.0.1)
  if (/^0\d+\./.test(hostname)) return true;
  return false;
};

/**
 * Validates a target URL against SSRF vulnerabilities
 */
const validateSafeUrl = async (rawUrl, { allowHttp = false } = {}) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { isSafe: false, reason: 'URL must be a valid string' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { isSafe: false, reason: 'Malformed URL format' };
  }

  // 1. Enforce HTTPS (unless test explicitly allows HTTP)
  if (parsed.protocol !== 'https:' && (!allowHttp || parsed.protocol !== 'http:')) {
    return { isSafe: false, reason: 'HTTPS protocol is required for tool webhooks' };
  }

  const hostname = parsed.hostname.toLowerCase().trim();

  // 2. Reject known blocked hostnames & alternative numeric encodings
  if (BLOCKED_HOSTNAMES.has(hostname) || isAlternativeIpFormat(hostname)) {
    return { isSafe: false, reason: `Target host "${hostname}" is prohibited` };
  }

  // 3. If hostname is directly an IP literal, validate immediately
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      return { isSafe: false, reason: `Target IP "${hostname}" is private or reserved` };
    }
    return { isSafe: true, resolvedIp: hostname, url: parsed.href };
  }

  // 4. Resolve DNS to verify underlying IP addresses against rebinding
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      return { isSafe: false, reason: `DNS lookup failed for host "${hostname}"` };
    }

    for (const record of records) {
      if (isBlockedIp(record.address)) {
        return {
          isSafe: false,
          reason: `Resolved IP "${record.address}" for host "${hostname}" is private or reserved`,
        };
      }
    }

    return {
      isSafe: true,
      resolvedIp: records[0].address,
      url: parsed.href,
    };
  } catch (err) {
    return { isSafe: false, reason: `DNS resolution failed: ${err.message}` };
  }
};

/**
 * Safe fetch wrapper that handles redirects recursively through the SSRF validator
 */
const safeFetch = async (targetUrl, options = {}, { maxRedirects = 3, allowHttp = false } = {}) => {
  let currentUrl = targetUrl;
  let redirectCount = 0;

  while (redirectCount <= maxRedirects) {
    const validation = await validateSafeUrl(currentUrl, { allowHttp });
    if (!validation.isSafe) {
      throw new AppError(`SSRF Security Violation: ${validation.reason}`, 400, 'SSRF_SECURITY_ERROR');
    }

    // Explicitly disable native automatic redirect following
    const response = await fetch(currentUrl, {
      ...options,
      redirect: 'manual',
    });

    // Check for 3xx redirect status
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) {
        throw new AppError('Redirect returned with missing Location header', 400, 'INVALID_REDIRECT');
      }

      redirectCount += 1;
      if (redirectCount > maxRedirects) {
        throw new AppError(`Maximum redirect limit (${maxRedirects}) exceeded`, 400, 'TOO_MANY_REDIRECTS');
      }

      // Resolve relative redirect locations against current URL
      currentUrl = new URL(location, currentUrl).href;
      logger.info(`[SSRFGuard] Validating redirect hop #${redirectCount} to: ${currentUrl}`);
      continue;
    }

    return response;
  }
};

module.exports = {
  validateSafeUrl,
  safeFetch,
  isBlockedIp,
  isAlternativeIpFormat,
};
