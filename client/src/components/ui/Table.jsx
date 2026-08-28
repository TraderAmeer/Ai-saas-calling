import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Table = ({ children, className = '', ...props }) => {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table
        className={twMerge(
          'w-full text-left text-sm text-slate-700 border-collapse',
          className
        )}
        {...props}
      >
        {children}
      </table>
    </div>
  );
};

export const Thead = ({ children, className = '' }) => {
  return (
    <thead
      className={twMerge(
        'bg-slate-50 text-xs uppercase font-semibold text-slate-500 tracking-wider border-b border-slate-200',
        className
      )}
    >
      {children}
    </thead>
  );
};

export const Tbody = ({ children, className = '' }) => {
  return (
    <tbody className={twMerge('divide-y divide-slate-100', className)}>
      {children}
    </tbody>
  );
};

export const Tr = ({ children, className = '', hover = true, ...props }) => {
  return (
    <tr
      className={twMerge(
        'transition-colors',
        hover && 'hover:bg-slate-50/80',
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
};

export const Th = ({ children, className = '', ...props }) => {
  return (
    <th className={twMerge('px-5 py-3.5 font-semibold', className)} {...props}>
      {children}
    </th>
  );
};

export const Td = ({ children, className = '', ...props }) => {
  return (
    <td
      className={twMerge('px-5 py-3.5 text-slate-700 text-sm', className)}
      {...props}
    >
      {children}
    </td>
  );
};

export default Table;
