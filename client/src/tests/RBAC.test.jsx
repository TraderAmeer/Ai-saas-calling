import { describe, it, expect } from 'vitest';
import { hasPermission, ROLE_RANKS } from '../constants/permissions';

describe('Frontend RBAC Permission Helpers', () => {
  it('correctly orders role ranks', () => {
    expect(ROLE_RANKS.owner).toBeGreaterThan(ROLE_RANKS.admin);
    expect(ROLE_RANKS.admin).toBeGreaterThan(ROLE_RANKS.manager);
    expect(ROLE_RANKS.manager).toBeGreaterThan(ROLE_RANKS.agent);
    expect(ROLE_RANKS.agent).toBeGreaterThan(ROLE_RANKS.viewer);
  });

  it('permits organization update only for owner and admin', () => {
    expect(hasPermission('owner', 'organization.update')).toBe(true);
    expect(hasPermission('admin', 'organization.update')).toBe(true);
    expect(hasPermission('manager', 'organization.update')).toBe(false);
    expect(hasPermission('agent', 'organization.update')).toBe(false);
    expect(hasPermission('viewer', 'organization.update')).toBe(false);
  });

  it('permits user creation only for owner and admin', () => {
    expect(hasPermission('owner', 'users.create')).toBe(true);
    expect(hasPermission('admin', 'users.create')).toBe(true);
    expect(hasPermission('manager', 'users.create')).toBe(false);
    expect(hasPermission('agent', 'users.create')).toBe(false);
    expect(hasPermission('viewer', 'users.create')).toBe(false);
  });

  it('permits user viewing for owner, admin, and manager', () => {
    expect(hasPermission('owner', 'users.view')).toBe(true);
    expect(hasPermission('admin', 'users.view')).toBe(true);
    expect(hasPermission('manager', 'users.view')).toBe(true);
    expect(hasPermission('agent', 'users.view')).toBe(false);
    expect(hasPermission('viewer', 'users.view')).toBe(false);
  });
});
