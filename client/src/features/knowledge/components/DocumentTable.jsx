import React from 'react';
import { FileText, RotateCcw, Trash2, Eye, AlertCircle, Clock, CheckCircle2, Loader2 } from 'lucide-react';
import Table, { Thead, Tbody, Tr, Th, Td } from '../../../components/ui/Table';
import Badge from '../../../components/ui/Badge';

export const DocumentTable = ({
  documents,
  onInspectChunks,
  onRetry,
  onDelete,
  canEdit,
}) => {
  const getStatusBadge = (doc) => {
    switch (doc.status) {
      case 'indexed':
        return (
          <Badge variant="success" size="sm" className="gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Indexed
          </Badge>
        );
      case 'failed':
        return (
          <div className="flex items-center gap-1.5">
            <Badge variant="danger" size="sm" className="gap-1">
              <AlertCircle className="w-3 h-3" />
              Failed
            </Badge>
            {doc.processingError && (
              <span className="text-[10px] text-rose-600 truncate max-w-[150px]" title={doc.processingError}>
                {doc.processingError}
              </span>
            )}
          </div>
        );
      case 'extracting':
      case 'chunking':
      case 'embedding':
        return (
          <Badge variant="warning" size="sm" className="gap-1 animate-pulse">
            <Loader2 className="w-3 h-3 animate-spin" />
            {doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}...
          </Badge>
        );
      case 'pending':
      default:
        return (
          <Badge variant="neutral" size="sm" className="gap-1">
            <Clock className="w-3 h-3" />
            Queued
          </Badge>
        );
    }
  };

  return (
    <Table>
      <Thead>
        <Tr>
          <Th>Document Name</Th>
          <Th>Type</Th>
          <Th>Status</Th>
          <Th>Chunks</Th>
          <Th>Tokens</Th>
          <Th className="text-right">Actions</Th>
        </Tr>
      </Thead>
      <Tbody>
        {documents.map((doc) => (
          <Tr key={doc._id}>
            <Td>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 flex-shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 text-xs truncate block">
                    {doc.name}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {doc.fileSize ? `${(doc.fileSize / 1024).toFixed(1)} KB` : 'Text Snippet'}
                  </span>
                </div>
              </div>
            </Td>

            <Td>
              <Badge variant="neutral" size="sm" className="uppercase font-mono text-[10px]">
                {doc.sourceType}
              </Badge>
            </Td>

            <Td>{getStatusBadge(doc)}</Td>

            <Td className="font-mono text-xs text-slate-700">
              {doc.status === 'indexed' ? doc.chunkCount || 0 : '—'}
            </Td>

            <Td className="font-mono text-xs text-slate-700">
              {doc.status === 'indexed' ? (doc.tokenCount ? `${(doc.tokenCount / 1000).toFixed(1)}k` : '0') : '—'}
            </Td>

            <Td className="text-right">
              <div className="flex items-center justify-end gap-1.5">
                {doc.status === 'indexed' && (
                  <button
                    type="button"
                    onClick={() => onInspectChunks(doc)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors"
                    title="Inspect Chunks"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                )}

                {doc.status === 'failed' && canEdit && (
                  <button
                    type="button"
                    onClick={() => onRetry(doc._id)}
                    className="p-1.5 text-amber-600 hover:text-amber-700 transition-colors"
                    title="Retry Ingestion"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onDelete(doc._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                    title="Delete Document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
};

export default DocumentTable;
