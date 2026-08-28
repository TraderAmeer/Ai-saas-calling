const crypto = require('crypto');

/**
 * Converts a string to a clean URL-friendly slug
 * @param {string} text
 * @returns {string}
 */
const generateSlug = (text) => {
  if (!text || typeof text !== 'string') {
    return `org-${crypto.randomBytes(4).toString('hex')}`;
  }

  const slug = text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\W-]+/g, '-') // Replace spaces and non-word chars with hyphen
    .replace(/^-+|-+$/g, '');   // Remove leading/trailing hyphens

  return slug || `org-${crypto.randomBytes(4).toString('hex')}`;
};

/**
 * Generates a unique collision suffix
 * @param {string} baseSlug
 * @returns {string}
 */
const appendSlugSuffix = (baseSlug) => {
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${baseSlug}-${suffix}`;
};

module.exports = {
  generateSlug,
  appendSlugSuffix,
};
