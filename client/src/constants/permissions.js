/**
 * Frontend UX permission mappings
 * NOTE: Frontend permissions are strictly for UX display purposes.
 * Backend RBAC remains the authoritative security boundary.
 */

export const ROLE_RANKS = {
  owner: 5,
  admin: 4,
  manager: 3,
  agent: 2,
  viewer: 1,
};

export const PERMISSIONS = {
  'organization.view': ['owner', 'admin', 'manager', 'agent', 'viewer'],
  'organization.update': ['owner', 'admin'],
  'users.view': ['owner', 'admin', 'manager'],
  'users.create': ['owner', 'admin'],
  'users.update': ['owner', 'admin'],
  'users.delete': ['owner'],
  'agents.manage': ['owner', 'admin', 'manager'],
  'calls.view': ['owner', 'admin', 'manager', 'agent', 'viewer'],
  'billing.manage': ['owner'],
};

/**
 * Checks if a role has the specified permission for UI visibility
 * @param {string} userRole
 * @param {string} permissionKey
 * @returns {boolean}
 */
export const hasPermission = (userRole, permissionKey) => {
  if (!userRole) return false;
  const allowedRoles = PERMISSIONS[permissionKey];
  if (!allowedRoles) return false;
  return allowedRoles.includes(userRole);
};
