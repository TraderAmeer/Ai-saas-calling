import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { BookOpen, AlertCircle } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';
import { knowledgeApi } from '../api/knowledgeApi';
import { getErrorMessage } from '../../../utils/error';

export const CreateKnowledgeBaseModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [chunkSize, setChunkSize] = useState(500);
  const [chunkOverlap, setChunkOverlap] = useState(50);
  const [error, setError] = useState(null);

  const createMutation = useMutation({
    mutationFn: (data) => knowledgeApi.createKnowledgeBase(data),
    onSuccess: (newKb) => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-bases'] });
      onClose();
      navigate(`/app/knowledge/${newKb._id}`);
    },
    onError: (err) => {
      setError(getErrorMessage(err));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Knowledge base name is required');
      return;
    }

    createMutation.mutate({
      name: name.trim(),
      description: description.trim(),
      configuration: {
        chunkSize: parseInt(chunkSize, 10) || 500,
        chunkOverlap: parseInt(chunkOverlap, 10) || 50,
      },
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Knowledge Base" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Input
          label="Knowledge Base Name"
          placeholder="e.g. Clinic Support Documents, Pricing & Return Policies"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Briefly describe what business knowledge this base contains..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Chunk Size (words)
            </label>
            <input
              type="number"
              min="100"
              max="2000"
              value={chunkSize}
              onChange={(e) => setChunkSize(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Chunk Overlap (words)
            </label>
            <input
              type="number"
              min="0"
              max="500"
              value={chunkOverlap}
              onChange={(e) => setChunkOverlap(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createMutation.isPending}>
            Create Knowledge Base
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CreateKnowledgeBaseModal;
