import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Rocket, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import { publishModalSchema } from '../schemas/agentSchemas';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';

export const PublishModal = ({
  isOpen,
  onClose,
  onConfirmPublish,
  isPending,
  agent,
}) => {
  const [serverError, setServerError] = useState(null);

  const nextVersion = (agent?.versionCounter || 0) + 1;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(publishModalSchema),
    defaultValues: {
      changeNote: '',
    },
  });

  const onSubmit = async (data) => {
    setServerError(null);
    try {
      await onConfirmPublish(data.changeNote);
      reset();
      onClose();
    } catch (err) {
      setServerError(err.message || 'Failed to publish agent release');
    }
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
      title="Publish Agent Version"
      description="Create an immutable, frozen snapshot of the current working draft for live call execution."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-100 space-y-2 text-xs text-indigo-950">
          <div className="flex items-center gap-2 font-bold text-indigo-700">
            <Rocket className="w-4 h-4" />
            <span>Publishing Release Version {nextVersion}</span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            This operation will validate prompts and voice settings, freeze the current draft into an immutable snapshot, and make <strong>v{nextVersion}</strong> the active target for telephony and conversations.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Release Note / Change Summary (Optional)
          </label>
          <textarea
            rows={3}
            placeholder={`e.g. Added appointment booking tool and adjusted greeting tone`}
            className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
            {...register('changeNote')}
          />
          {errors.changeNote && (
            <p className="mt-1 text-xs text-rose-600">{errors.changeNote.message}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isPending}
            leftIcon={Rocket}
          >
            Confirm & Publish v{nextVersion}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default PublishModal;
