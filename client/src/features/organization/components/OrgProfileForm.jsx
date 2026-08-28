import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDispatch, useSelector } from 'react-redux';
import { Building2, Globe, Shield, Calendar, Check, AlertCircle } from 'lucide-react';
import { orgApi } from '../api/orgApi';
import { updateOrganization, selectCurrentUser } from '../../../app/store/slices/authSlice';
import { hasPermission } from '../../../constants/permissions';
import { formatDate, formatPlan } from '../../../utils/formatters';
import { getErrorMessage } from '../../../utils/error';
import Card, { CardHeader, CardContent, CardFooter } from '../../../components/ui/Card';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import StatusBadge from '../../../components/common/StatusBadge';
import Spinner from '../../../components/ui/Spinner';
import ErrorState from '../../../components/ui/ErrorState';

export const OrgProfileForm = () => {
  const [successMessage, setSuccessMessage] = useState(null);
  const [serverError, setServerError] = useState(null);

  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);

  const canEdit = hasPermission(currentUser?.role, 'organization.update');

  const { data: organization, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['organization', 'me'],
    queryFn: orgApi.getMyOrganization,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm({
    defaultValues: {
      name: '',
    },
  });

  useEffect(() => {
    if (organization) {
      reset({ name: organization.name });
    }
  }, [organization, reset]);

  const mutation = useMutation({
    mutationFn: orgApi.updateMyOrganization,
    onSuccess: (updatedOrg) => {
      queryClient.setQueryData(['organization', 'me'], updatedOrg);
      dispatch(updateOrganization(updatedOrg));
      setSuccessMessage('Organization profile updated successfully');
      setServerError(null);
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err) => {
      setServerError(getErrorMessage(err));
      setSuccessMessage(null);
    },
  });

  const onSubmit = (data) => {
    mutation.mutate({ name: data.name });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader
          title="Organization Profile"
          description="Manage your organization workspace information and tenant settings"
        />

        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-6">
            {successMessage && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
                <Check className="w-4 h-4" />
                <span>{successMessage}</span>
              </div>
            )}

            {serverError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Organization Name"
                placeholder="Acme Corp"
                disabled={!canEdit}
                leftIcon={Building2}
                {...register('name', { required: 'Organization name is required' })}
              />

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Tenant Slug (Unique)
                </label>
                <div className="flex items-center px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-mono text-slate-600">
                  <Globe className="w-4 h-4 mr-2 text-slate-400" />
                  <span>{organization?.slug}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Subscription Tier
                </span>
                <Badge variant="primary" size="md">
                  {formatPlan(organization?.plan)}
                </Badge>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Account Status
                </span>
                <StatusBadge status={organization?.status} />
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Created Date
                </span>
                <div className="text-sm font-medium text-slate-700 flex items-center gap-1.5 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{formatDate(organization?.createdAt)}</span>
                </div>
              </div>
            </div>

            {!canEdit && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                <Shield className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span>
                  You have read-only access. Only organization <strong>Owners</strong> and <strong>Admins</strong> can edit organization details.
                </span>
              </div>
            )}
          </CardContent>

          {canEdit && (
            <CardFooter className="justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => reset({ name: organization?.name })}
                disabled={!isDirty || mutation.isPending}
              >
                Discard Changes
              </Button>
              <Button
                type="submit"
                size="sm"
                isLoading={mutation.isPending}
                disabled={!isDirty}
              >
                Save Changes
              </Button>
            </CardFooter>
          )}
        </form>
      </Card>
    </div>
  );
};

export default OrgProfileForm;
