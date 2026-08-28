import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Mic } from 'lucide-react';
import {
  setCredentials,
  clearCredentials,
  selectIsInitialized,
} from '../store/slices/authSlice';
import { authApi } from '../../features/auth/api/authApi';
import Spinner from '../../components/ui/Spinner';

export const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();
  const isInitialized = useSelector(selectIsInitialized);

  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        // Attempt silent refresh via HTTP-only cookie
        const data = await authApi.refresh();
        if (isMounted && data) {
          dispatch(
            setCredentials({
              user: data.user,
              organization: data.organization,
              accessToken: data.accessToken,
            })
          );
        }
      } catch {
        if (isMounted) {
          dispatch(clearCredentials());
        }
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, [dispatch]);

  // Render splash screen during initial silent authentication resolution
  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white relative overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white shadow-2xl shadow-indigo-500/40 mb-4 animate-pulse">
            <Mic className="w-8 h-8" />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white">
            Vocalis AI
          </h1>
          <p className="text-xs uppercase tracking-widest text-indigo-400 font-semibold mt-1 mb-6">
            Loading Workspace Session...
          </p>

          <Spinner size="md" className="text-indigo-400" />
        </div>
      </div>
    );
  }

  return children;
};

export default AuthProvider;
