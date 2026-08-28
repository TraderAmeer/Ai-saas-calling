import React from 'react';
import Badge from '../ui/Badge';
import { formatStatus } from '../../utils/formatters';

export const StatusBadge = ({ status, size = 'sm', className = '' }) => {
  const statusVariants = {
    active: 'success',
    suspended: 'danger',
    pending: 'warning',
    cancelled: 'neutral',
  };

  return (
    <Badge
      variant={statusVariants[status] || 'neutral'}
      size={size}
      className={className}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-80" />
      {formatStatus(status)}
    </Badge>
  );
};

export default StatusBadge;
