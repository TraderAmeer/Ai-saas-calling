import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Card = ({ children, className = '', ...props }) => {
  return (
    <div
      className={twMerge(
        'bg-white border border-slate-200/80 rounded-xl shadow-card transition-shadow duration-150',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({
  title,
  description,
  action,
  children,
  className = '',
}) => {
  return (
    <div
      className={twMerge(
        'px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4',
        className
      )}
    >
      {title || description ? (
        <div>
          {title && (
            <h3 className="text-base font-semibold text-slate-900 leading-tight">
              {title}
            </h3>
          )}
          {description && (
            <p className="text-xs text-slate-500 mt-1">{description}</p>
          )}
        </div>
      ) : null}
      {children}
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
};

export const CardContent = ({ children, className = '' }) => {
  return <div className={twMerge('p-6', className)}>{children}</div>;
};

export const CardFooter = ({ children, className = '' }) => {
  return (
    <div
      className={twMerge(
        'px-6 py-3.5 bg-slate-50/75 border-t border-slate-100 rounded-b-xl flex items-center justify-between text-sm',
        className
      )}
    >
      {children}
    </div>
  );
};

export default Card;
