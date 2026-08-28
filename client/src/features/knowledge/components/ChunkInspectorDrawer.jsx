import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layers, Hash, FileText } from 'lucide-react';
import Drawer from '../../../components/ui/Drawer';
import Badge from '../../../components/ui/Badge';
import Spinner from '../../../components/ui/Spinner';
import ErrorState from '../../../components/ui/ErrorState';
import { knowledgeApi } from '../api/knowledgeApi';
import { getErrorMessage } from '../../../utils/error';

export const ChunkInspectorDrawer = ({
  isOpen,
  onClose,
  knowledgeBaseId,
  document,
}) => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['document-chunks', knowledgeBaseId, document?._id],
    queryFn: () => knowledgeApi.getDocumentChunks(knowledgeBaseId, document._id, { limit: 100 }),
    enabled: Boolean(isOpen && knowledgeBaseId && document?._id),
  });

  const chunks = data?.chunks || [];

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={`Chunk Inspector: ${document?.name || 'Document'}`}
      size="lg"
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-500">
          Inspect how this document was recursively tokenized and sliced into deterministic vector chunks for semantic retrieval.
        </p>

        {isLoading ? (
          <div className="py-12 flex items-center justify-center">
            <Spinner size="lg" className="text-indigo-600" />
          </div>
        ) : isError ? (
          <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
        ) : chunks.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No chunks found for this document.
          </div>
        ) : (
          <div className="space-y-4">
            {chunks.map((chunk) => (
              <div
                key={chunk._id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">
                      Chunk #{chunk.chunkIndex + 1}
                    </span>
                    {chunk.metadata?.sectionHeader && (
                      <Badge variant="primary" size="sm">
                        {chunk.metadata.sectionHeader}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-400">
                      {chunk.tokenCount} tokens
                    </span>
                    <Badge variant="neutral" size="sm" className="font-mono text-[10px]">
                      {chunk.dimensions || 1536}d
                    </Badge>
                  </div>
                </div>

                <p className="font-mono text-[10px] text-slate-400 truncate">
                  ID: {chunk.chunkId}
                </p>

                <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {chunk.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default ChunkInspectorDrawer;
