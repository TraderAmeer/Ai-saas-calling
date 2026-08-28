import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Search, Sparkles, FileText, CheckCircle2, AlertCircle, Eye, Sliders } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../components/ui/Card';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import { knowledgeApi } from '../api/knowledgeApi';
import { getErrorMessage } from '../../../utils/error';

export const RetrievalPlayground = ({ knowledgeBaseId }) => {
  const [queryText, setQueryText] = useState('');
  const [topK, setTopK] = useState(4);
  const [threshold, setThreshold] = useState(0.2);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const queryMutation = useMutation({
    mutationFn: (data) => knowledgeApi.semanticQuery(knowledgeBaseId, data),
    onSuccess: (data) => {
      setResults(data);
      setError(null);
    },
    onError: (err) => {
      setError(getErrorMessage(err));
    },
  });

  const handleSearch = (e) => {
    e.preventDefault();
    if (!queryText.trim()) return;

    queryMutation.mutate({
      query: queryText.trim(),
      topK: parseInt(topK, 10),
      threshold: parseFloat(threshold),
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="Semantic Retrieval & Grounding Tester"
          description="Test vector similarity search against your indexed documents with custom relevance thresholds."
        />
        <CardContent className="space-y-6">
          <form onSubmit={handleSearch} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="e.g. What are your opening hours on Sunday? What is the return policy?"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  leftIcon={Search}
                  required
                />
              </div>
              <Button type="submit" isLoading={queryMutation.isPending} leftIcon={Sparkles}>
                Search
              </Button>
            </div>

            {/* Threshold & TopK tuning */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Top-K Results</span>
                  <span className="font-mono font-bold text-indigo-600">{topK} chunks</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={topK}
                  onChange={(e) => setTopK(parseInt(e.target.value, 10))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Similarity Threshold</span>
                  <span className="font-mono font-bold text-indigo-600">
                    {(threshold * 100).toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="0.9"
                  step="0.05"
                  value={threshold}
                  onChange={(e) => setThreshold(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>
          </form>

          {/* Results Display */}
          {results && (
            <div className="space-y-4 pt-4 border-t border-slate-100 animate-in fade-in">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Retrieved Sources ({results.resultsCount} matches)
                </h4>
                <Badge variant="neutral" size="sm">
                  Profile: {results.profileId}
                </Badge>
              </div>

              {results.resultsCount === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-xs text-slate-500">
                    No chunks met the similarity threshold of {(threshold * 100).toFixed(0)}%. Try lowering the threshold or refining your search query.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {results.results.map((result, idx) => (
                    <div
                      key={result.chunkId || idx}
                      className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-indigo-600" />
                            {result.documentName}
                          </span>
                          {result.sectionHeader && (
                            <Badge variant="primary" size="sm">
                              {result.sectionHeader}
                            </Badge>
                          )}
                        </div>

                        <Badge
                          variant={result.score > 0.7 ? 'success' : 'warning'}
                          size="sm"
                          className="font-mono"
                        >
                          {(result.score * 100).toFixed(1)}% Match
                        </Badge>
                      </div>

                      <p className="text-xs font-mono text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100 leading-relaxed whitespace-pre-wrap">
                        {result.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default RetrievalPlayground;
