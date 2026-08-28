import React from 'react';
import OrgProfileForm from '../features/organization/components/OrgProfileForm';

export const SettingsPage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Organization Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Configure your multi-tenant workspace profile, identity, and company parameters.
        </p>
      </div>

      <OrgProfileForm />
    </div>
  );
};

export default SettingsPage;
