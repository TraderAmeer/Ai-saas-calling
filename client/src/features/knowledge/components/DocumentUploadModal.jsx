import React, { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import { knowledgeApi } from '../api/knowledgeApi';
import { getErrorMessage } from '../../../utils/error';

export const DocumentUploadModal = ({ isOpen, onClose, knowledgeBaseId }) => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedInfo, setUploadedInfo] = useState(null);

  const uploadMutation = useMutation({
    mutationFn: (formData) => knowledgeApi.uploadDocument(knowledgeBaseId, formData),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['documents', knowledgeBaseId] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-base', knowledgeBaseId] });
      setUploadedInfo(data.document);
    },
    onError: (err) => {
      setError(getErrorMessage(err));
    },
  });

  const validateAndSetFile = (file) => {
    setError(null);
    if (!file) return;

    const allowedExts = ['.pdf', '.docx', '.txt', '.md', '.markdown'];
    const name = file.name.toLowerCase();
    const hasValidExt = allowedExts.some((ext) => name.endsWith(ext));

    if (!hasValidExt) {
      setError('Invalid file format. Only PDF, DOCX, TXT, and Markdown files are supported.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('File exceeds maximum 20MB upload limit.');
      return;
    }

    setSelectedFile(file);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a file to upload');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('replaceExisting', replaceExisting);

    uploadMutation.mutate(formData);
  };

  const handleClose = () => {
    setSelectedFile(null);
    setReplaceExisting(false);
    setError(null);
    setUploadedInfo(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Upload Knowledge Document" size="md">
      {uploadedInfo ? (
        <div className="space-y-4 text-center py-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Document Accepted for Ingestion</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              <strong>{uploadedInfo.name}</strong> has been enqueued (202 Accepted). The background worker will extract text, generate chunk vectors, and index it.
            </p>
          </div>

          <div className="pt-4 flex justify-center gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setSelectedFile(null);
                setUploadedInfo(null);
              }}
            >
              Upload Another
            </Button>
            <Button onClick={handleClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Dropzone */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50/50'
                : selectedFile
                ? 'border-emerald-300 bg-emerald-50/30'
                : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.markdown"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  validateAndSetFile(e.target.files[0]);
                }
              }}
              className="hidden"
            />

            {selectedFile ? (
              <div className="space-y-2">
                <FileText className="w-10 h-10 mx-auto text-emerald-600" />
                <p className="text-xs font-bold text-slate-800">{selectedFile.name}</p>
                <p className="text-[11px] text-slate-500">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="w-10 h-10 mx-auto text-slate-400" />
                <p className="text-xs font-bold text-slate-800">
                  Click or drag file here to upload
                </p>
                <p className="text-[11px] text-slate-400">
                  Supports PDF, DOCX, TXT, Markdown (Max 20MB)
                </p>
              </div>
            )}
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs text-slate-700 font-medium">
              Replace existing document if filename already exists
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!selectedFile}
              isLoading={uploadMutation.isPending}
            >
              Upload Document
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default DocumentUploadModal;
