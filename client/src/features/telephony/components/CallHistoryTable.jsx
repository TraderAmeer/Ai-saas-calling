import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PhoneIncoming, PhoneOutgoing, Clock, DollarSign, ChevronRight, Bot } from 'lucide-react';
import Badge from '../../../components/ui/Badge';

export const CallHistoryTable = ({ calls = [], isLoading }) => {
  const navigate = useNavigate();

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success" size="sm">Completed</Badge>;
      case 'active':
        return <Badge variant="info" size="sm">Active Call</Badge>;
      case 'ringing':
        return <Badge variant="warning" size="sm">Ringing</Badge>;
      case 'failed':
      case 'cancelled':
        return <Badge variant="danger" size="sm">{status}</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  const formatDuration = (seconds = 0) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400 text-sm">
        Loading call records...
      </div>
    );
  }

  if (calls.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <Bot className="w-10 h-10 mx-auto text-slate-300 mb-3" />
        <h4 className="text-slate-800 font-semibold text-sm">No Calls Recorded Yet</h4>
        <p className="text-slate-500 text-xs mt-1">Initiate an outbound call or dial an assigned phone number.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-medium">
            <tr>
              <th className="py-3 px-4">Direction & Contact</th>
              <th className="py-3 px-4">AI Voice Agent</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Duration</th>
              <th className="py-3 px-4">Total Cost</th>
              <th className="py-3 px-4">Date & Time</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {calls.map((call) => {
              const isInbound = call.direction === 'inbound';
              const displayContact = isInbound ? call.fromNumber : call.toNumber;

              return (
                <tr
                  key={call._id}
                  onClick={() => navigate(`/app/calls/${call._id}`)}
                  className="hover:bg-slate-50/60 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                          isInbound ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'
                        }`}
                      >
                        {isInbound ? <PhoneIncoming className="w-3.5 h-3.5" /> : <PhoneOutgoing className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900">{displayContact}</div>
                        <div className="text-[10px] text-slate-400 capitalize">{call.direction} Call</div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-800">{call.agentId?.name || 'Unassigned'}</div>
                    {call.agentVersionId?.versionNumber && (
                      <span className="text-[10px] text-indigo-600">v{call.agentVersionId.versionNumber} Snapshot</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4">{getStatusBadge(call.status)}</td>

                  <td className="py-3.5 px-4 text-slate-600">
                    <div className="flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{formatDuration(call.durationSeconds)}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-slate-700 font-mono">
                    <div className="flex items-center gap-0.5 text-emerald-700 font-medium">
                      <DollarSign className="w-3 h-3" />
                      <span>{((call.cost?.totalCostCents || 0) / 100).toFixed(4)}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-slate-500">
                    {new Date(call.createdAt).toLocaleString()}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CallHistoryTable;
