import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import Badge from '../../../components/ui/Badge';

export const CitationAccordion = ({ citations = [] }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!citations || citations.length === 0) return null;

  return (
    <div className="mt-2 border border-indigo-100 rounded-lg bg-indigo-50/40 overflow-hidden text-xs">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-1.5 text-left text-indigo-900 hover:bg-indigo-50 transition-colors"
      >
        <div className="flex items-center gap-1.5 font-medium">
          <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
          <span>Grounded Sources ({citations.length})</span>
        </div>
        {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-indigo-400" /> : <ChevronDown className="w-3.5 h-3.5 text-indigo-400" />}
      </button>

      {isOpen && (
        <div className="p-2.5 border-t border-indigo-100 bg-white space-y-2">
          {citations.map((c, idx) => (
            <div key={idx} className="p-2 rounded bg-slate-50 border border-slate-100 text-[11px]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-slate-800 truncate">{c.documentName || 'Document'}</span>
                {c.score !== undefined && (
                  <Badge variant="success" size="sm">
                    {Math.round(c.score * 100)}% Match
                  </Badge>
                )}
              </div>
              <p className="text-slate-600 italic line-clamp-3 bg-white p-1.5 rounded border border-slate-100">
                "{c.snippet}"
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CitationAccordion;
