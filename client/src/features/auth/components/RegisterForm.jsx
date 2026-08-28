import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Building2, User, Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { registerSchema } from '../schemas/authSchemas';
import { authApi } from '../api/authApi';
import { setCredentials } from '../../../app/store/slices/authSlice';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import { getErrorMessage } from '../../../utils/error';

export const RegisterForm = () => {
  const [serverError, setServerError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organizationName: '',
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (data) => {
    setServerError(null);
    setIsLoading(true);

    try {
      const response = await authApi.register({
        organizationName: data.organizationName,
        name: data.name,
        email: data.email,
        password: data.password,
      });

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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">
          Create Organization
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Set up your team workspace and owner account
        </p>
      </div>

      {serverError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <Input
        label="Organization / Company Name"
        type="text"
        placeholder="Acme Technologies Ltd."
        leftIcon={Building2}
        error={errors.organizationName?.message}
        {...register('organizationName')}
      />

      <Input
        label="Your Full Name"
        type="text"
        placeholder="Alex Mercer"
        autoComplete="name"
        leftIcon={User}
        error={errors.name?.message}
        {...register('name')}
      />

      <Input
        label="Work Email Address"
        type="email"
        placeholder="alex@acme.com"
        autoComplete="email"
        leftIcon={Mail}
        error={errors.email?.message}
        {...register('email')}
      />

      <Input
        label="Create Password"
        type="password"
        placeholder="••••••••"
        autoComplete="new-password"
        leftIcon={Lock}
        helperText="Must be 8+ chars with uppercase, lowercase, and number"
        error={errors.password?.message}
        {...register('password')}
      />

      <Input
        label="Confirm Password"
        type="password"
        placeholder="••••••••"
        autoComplete="new-password"
        leftIcon={Lock}
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <Button
        type="submit"
        className="w-full mt-2"
        isLoading={isLoading}
        rightIcon={ArrowRight}
      >
        Create Workspace & Launch
      </Button>

      <div className="text-center pt-2 border-t border-slate-100">
        <p className="text-xs text-slate-500">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-500 transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </form>
  );
};

export default RegisterForm;
