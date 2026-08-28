const organizationService = require('../services/organization.service');
const { sendSuccess } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const getMyOrganization = asyncHandler(async (req, res) => {
  const organization = await organizationService.getOrganizationById(req.auth.organizationId);
  return sendSuccess(res, organization.toSafeObject(), 'Organization profile retrieved');
});

const updateMyOrganization = asyncHandler(async (req, res) => {
  const updatedOrg = await organizationService.updateOrganization(req.auth.organizationId, req.body);
  return sendSuccess(res, updatedOrg.toSafeObject(), 'Organization profile updated successfully');
});

module.exports = {
  getMyOrganization,
  updateMyOrganization,
};
