import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ArrowLeft } from 'lucide-react';
import Button from '../components/ui/Button';

export const NotFoundPage = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-6 shadow-sm">
        <HelpCircle className="w-8 h-8" />
      </div>

      <h1 className="text-3xl font-bold text-slate-900 tracking-tight mb-2">
        Page Not Found (404)
      </h1>
      <p className="text-sm text-slate-500 max-w-md mb-8">
        The requested URL does not exist or has been moved to another path in the application.
      </p>

      <Link to="/app/dashboard">
        <Button leftIcon={ArrowLeft}>Back to Dashboard</Button>
      </Link>
    </div>
  );
};

export default NotFoundPage;
