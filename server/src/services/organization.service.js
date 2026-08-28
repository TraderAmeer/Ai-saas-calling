const Organization = require('../models/Organization');
const { generateSlug, appendSlugSuffix } = require('../utils/slugify');
const AppError = require('../utils/AppError');

/**
 * Creates an organization and guarantees unique slug handling concurrent race conditions
 * @param {string} name
 * @returns {Promise<Organization>}
 */
const createOrganizationWithUniqueSlug = async (name) => {
  let baseSlug = generateSlug(name);
  let currentSlug = baseSlug;
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    try {
      const organization = await Organization.create({
        name,
        slug: currentSlug,
        status: 'active',
        plan: 'starter',
      });
      return organization;
    } catch (error) {
      if (error.code === 11000 && error.keyPattern && error.keyPattern.slug) {
        attempts += 1;
        currentSlug = appendSlugSuffix(baseSlug);
      } else {
        throw error;
      }
    }
  }

  throw new AppError('Failed to generate a unique organization identifier. Please try a different name.', 409, 'SLUG_COLLISION');
};

/**
 * Gets organization by ID
 * @param {string} organizationId
 * @returns {Promise<Organization>}
 */
const getOrganizationById = async (organizationId) => {
  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new AppError('Organization not found', 404, 'NOT_FOUND');
  }
  return organization;
};

/**
 * Updates organization profile
 * @param {string} organizationId
 * @param {Object} updateData
 * @returns {Promise<Organization>}
 */
const updateOrganization = async (organizationId, updateData) => {
  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new AppError('Organization not found', 404, 'NOT_FOUND');
  }

  if (updateData.name) {
    organization.name = updateData.name;
  }

  await organization.save();
  return organization;
};

module.exports = {
  createOrganizationWithUniqueSlug,
  getOrganizationById,
  updateOrganization,
};
