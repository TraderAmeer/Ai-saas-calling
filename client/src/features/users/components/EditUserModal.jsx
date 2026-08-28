import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { UserCog, AlertCircle, AlertTriangle } from 'lucide-react';
import { userApi } from '../api/userApi';
import { selectCurrentUser } from '../../../app/store/slices/authSlice';
import Modal from '../../../components/ui/Modal';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import { getErrorMessage } from '../../../utils/error';

export const EditUserModal = ({ user, isOpen, onClose }) => {
  const [serverError, setServerError] = useState(null);
  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);

  const isSelf = user?._id === currentUser?._id;
  const isOwner = currentUser?.role === 'owner';

  const roleOptions = isOwner
    ? [
        { value: 'owner', label: 'Owner — Full access' },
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

  const statusOptions = [
    { value: 'active', label: 'Active — Can sign in and perform tasks' },
    { value: 'suspended', label: 'Suspended — Access blocked' },
  ];

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm({
    defaultValues: {
      name: '',
      role: 'agent',
      status: 'active',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        name: user.name,
        role: user.role,
        status: user.status,
      });
      setServerError(null);
    }
  }, [user, reset]);

  const mutation = useMutation({
    mutationFn: (data) => userApi.updateUser(user._id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setServerError(null);
      onClose();
    },
    onError: (err) => {
      setServerError(getErrorMessage(err));
    },
  });

  const onSubmit = (data) => {
    setServerError(null);
    const payload = {};
    if (data.name !== user.name) payload.name = data.name;
    if (!isSelf && data.role !== user.role) payload.role = data.role;
    if (!isSelf && data.status !== user.status) payload.status = data.status;

    mutation.mutate(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Team Member"
      description={`Update settings and permissions for ${user?.email}`}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {isSelf && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>
              You are editing your own profile. You cannot change your own role or account status.
            </span>
          </div>
        )}

        <Input
          label="Full Name"
          placeholder="User name"
          {...register('name', { required: 'Name is required' })}
        />

        <Select
          label="Role"
          options={roleOptions}
          disabled={isSelf}
          helperText={isSelf ? 'Cannot modify own role' : undefined}
          {...register('role')}
        />

        <Select
          label="Status"
          options={statusOptions}
          disabled={isSelf}
          helperText={isSelf ? 'Cannot modify own status' : undefined}
          {...register('status')}
        />

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={mutation.isPending}
            disabled={!isDirty}
            leftIcon={UserCog}
          >
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default EditUserModal;
