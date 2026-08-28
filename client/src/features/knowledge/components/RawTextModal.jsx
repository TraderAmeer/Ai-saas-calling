import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileCode, AlertCircle } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';
import { knowledgeApi } from '../api/knowledgeApi';
import { getErrorMessage } from '../../../utils/error';

export const RawTextModal = ({ isOpen, onClose, knowledgeBaseId }) => {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceType, setSourceType] = useState('raw_text');
  const [error, setError] = useState(null);

  const ingestMutation = useMutation({
    mutationFn: (data) => knowledgeApi.ingestRawText(knowledgeBaseId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', knowledgeBaseId] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-base', knowledgeBaseId] });
      handleClose();
    },
    onError: (err) => {
      setError(getErrorMessage(err));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Snippet title is required');
      return;
    }
    if (!content.trim()) {
      setError('Content is required');
      return;
    }

    ingestMutation.mutate({
      title: title.trim(),
      content: content.trim(),
      sourceType,
    });
  };

  const handleClose = () => {
    setTitle('');
    setContent('');
    setSourceType('raw_text');
    setError(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Add Raw Text / FAQ Snippet" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Document Title"
            placeholder="e.g. Return Policy, Holiday Hours 2026"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <Select
            label="Format / Type"
            options={[
              { value: 'raw_text', label: 'Plain Text' },
              { value: 'markdown', label: 'Markdown (# Headers supported)' },
            ]}
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Content Body
          </label>
          <textarea
            rows={8}
            placeholder="Paste your FAQ question/answers, pricing list, or policies..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors leading-relaxed"
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={ingestMutation.isPending}>
            Ingest Snippet
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default RawTextModal;
