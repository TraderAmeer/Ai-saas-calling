import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from './Button';

export const ErrorState = ({
  title = 'Failed to load data',
  message = 'An unexpected error occurred while fetching information.',
  onRetry,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 rounded-xl border border-rose-100 bg-rose-50/40 ${className}`}>
      <div className="w-12 h-12 rounded-full bg-rose-100/80 flex items-center justify-center text-rose-600 mb-4 border border-rose-200 shadow-subtle">
        <AlertCircle className="w-6 h-6" />
      </div>

      <h3 className="text-base font-semibold text-slate-900 mb-1">{title}</h3>
      <p className="text-sm text-slate-600 max-w-sm mb-6">{message}</p>

      {onRetry && (
        <Button
          onClick={onRetry}
          variant="secondary"
          size="sm"
          leftIcon={RefreshCw}
        >
          Try Again
        </Button>
      )}
    </div>
  );
};

export default ErrorState;
