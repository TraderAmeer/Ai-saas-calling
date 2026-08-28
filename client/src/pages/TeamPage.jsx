import React from 'react';
import UserTable from '../features/users/components/UserTable';

export const TeamPage = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Team Members
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage user permissions, assign roles, and invite colleagues to your organization workspace.
        </p>
      </div>

      <UserTable />
    </div>
  );
};

export default TeamPage;
