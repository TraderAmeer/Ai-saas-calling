import React from 'react';
import Badge from '../ui/Badge';
import { formatRole } from '../../utils/formatters';

export const RoleBadge = ({ role, size = 'sm', className = '' }) => {
  const roleVariants = {
    owner: 'purple',
    admin: 'primary',
    manager: 'warning',
    agent: 'neutral',
    viewer: 'neutral',
  };

  return (
    <Badge
      variant={roleVariants[role] || 'neutral'}
      size={size}
      className={className}
    >
      {formatRole(role)}
    </Badge>
  );
};

export default RoleBadge;
