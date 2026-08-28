import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { UserPlus, Mail, User, Lock, AlertCircle } from 'lucide-react';
import { createUserSchema } from '../schemas/userSchemas';
import { userApi } from '../api/userApi';
import { selectCurrentUser } from '../../../app/store/slices/authSlice';
import Modal from '../../../components/ui/Modal';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import { getErrorMessage } from '../../../utils/error';

export const CreateUserModal = ({ isOpen, onClose }) => {
  const [serverError, setServerError] = useState(null);
  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);

  // Filter allowed roles based on current user's role (anti-escalation UX)
  const isOwner = currentUser?.role === 'owner';
  const roleOptions = isOwner
    ? [
        { value: 'admin', label: 'Admin — Manage team and settings' },
        { value: 'manager', label: 'Manager — Operational management' },
        { value: 'agent', label: 'Agent — Assigned calls and contacts' },
        { value: 'viewer', label: 'Viewer — Read-only access' },
      ]
    : [
        { value: 'manager', label: 'Manager — Operational management' },
        { value: 'agent', label: 'Agent — Assigned calls and contacts' },
        { value: 'viewer', label: 'Viewer — Read-only access' },
      ];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'agent',
    },
  });

  const mutation = useMutation({
    mutationFn: userApi.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      reset();
      setServerError(null);
      onClose();
    },
    onError: (err) => {
      setServerError(getErrorMessage(err));
    },
  });

  const onSubmit = (data) => {
    setServerError(null);
    mutation.mutate(data);
  };

  const handleClose = () => {
    reset();
    setServerError(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Team Member"
      description="Create a new user account with role-based access in this organization"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <Input
          label="Full Name"
          placeholder="Jane Doe"
          leftIcon={User}
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="Email Address"
          type="email"
          placeholder="jane@company.com"
          leftIcon={Mail}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Initial Password"
          type="password"
          placeholder="••••••••"
          leftIcon={Lock}
          helperText="Must be 8+ chars with uppercase, lowercase, and number"
          error={errors.password?.message}
          {...register('password')}
        />

        <Select
          label="Organization Role"
          options={roleOptions}
          error={errors.role?.message}
          {...register('role')}
        />

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={mutation.isPending}
            leftIcon={UserPlus}
          >
            Create Member
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CreateUserModal;
