import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Mail, Lock, LogIn, AlertCircle } from 'lucide-react';
import { loginSchema } from '../schemas/authSchemas';
import { authApi } from '../api/authApi';
import { setCredentials } from '../../../app/store/slices/authSlice';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import { getErrorMessage } from '../../../utils/error';

export const LoginForm = () => {
  const [serverError, setServerError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data) => {
    setServerError(null);
    setIsLoading(true);

    try {
      const response = await authApi.login(data);
      // Update Redux state
      dispatch(
        setCredentials({
          user: response.user,
          organization: response.organization,
          accessToken: response.accessToken,
        })
      );
      navigate('/app/dashboard');
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">
          Welcome back
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Enter your organization credentials to sign in
        </p>
      </div>

      {serverError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <Input
        label="Work Email"
        type="email"
        placeholder="name@company.com"
        autoComplete="email"
        leftIcon={Mail}
        error={errors.email?.message}
        {...register('email')}
      />

      <Input
        label="Password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
        leftIcon={Lock}
        error={errors.password?.message}
        {...register('password')}
      />

      <Button
        type="submit"
        className="w-full"
        isLoading={isLoading}
        leftIcon={LogIn}
      >
        Sign In to Workspace
      </Button>

      <div className="text-center pt-2 border-t border-slate-100">
        <p className="text-xs text-slate-500">
          Don&apos;t have an organization workspace?{' '}
          <Link
            to="/register"
            className="font-semibold text-indigo-600 hover:text-indigo-500 transition-colors"
          >
            Create one
          </Link>
        </p>
      </div>
    </form>
  );
};

export default LoginForm;
