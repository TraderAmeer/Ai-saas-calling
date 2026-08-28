import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Skeleton = ({ className = '', ...props }) => {
  return (
    <div
      className={twMerge('animate-pulse rounded-md bg-slate-200/80', className)}
      {...props}
    />
  );
};

export default Skeleton;
