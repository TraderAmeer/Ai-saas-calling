import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PhoneCall,
  PhoneOutgoing,
  PhoneIncoming,
  Search,
  Filter,
  Plus,
  Radio,
  Clock,
  DollarSign,
  TrendingUp,
  Hash,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';
import CallHistoryTable from '../features/telephony/components/CallHistoryTable';
import { telephonyApi } from '../features/telephony/api/telephonyApi';
import { agentApi } from '../features/agents/api/agentApi';

export const CallsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [page, setPage] = useState(1);

  // Outbound Call Modal state
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [selectedFromNumberId, setSelectedFromNumberId] = useState('');
  const [toNumberInput, setToNumberInput] = useState('');
  const [outboundError, setOutboundError] = useState(null);

  // Fetch calls
  const { data: callsData, isLoading: callsLoading } = useQuery({
    queryKey: ['calls', { page, status: statusFilter, direction: directionFilter, search }],
    queryFn: () =>
      telephonyApi.listCalls({
        page,
        limit: 15,
        status: statusFilter || undefined,
        direction: directionFilter || undefined,
        search: search || undefined,
      }),
  });

  // Fetch Analytics Overview
  const { data: analyticsData } = useQuery({
    queryKey: ['calls-analytics-overview'],
    queryFn: () => telephonyApi.getAnalyticsOverview(),
  });

  // Fetch numbers for outbound modal
  const { data: numbersData } = useQuery({
    queryKey: ['telephony-numbers-list'],
    queryFn: () => telephonyApi.listNumbers({ limit: 50 }),
    enabled: outboundModalOpen,
  });

  // Fetch agents for outbound modal
  const { data: agentsData } = useQuery({
    queryKey: ['agents-list-outbound'],
    queryFn: () => agentApi.listAgents({ limit: 50, status: 'published' }),
    enabled: outboundModalOpen,
  });

  // Outbound call mutation
  const outboundMutation = useMutation({
    mutationFn: (payload) => telephonyApi.initiateCall(payload),
    onSuccess: (data) => {
      setOutboundModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['calls'] });
      queryClient.invalidateQueries({ queryKey: ['calls-analytics-overview'] });
      navigate(`/app/calls/${data.call._id}`);
    },
    onError: (err) => {
      setOutboundError(err.response?.data?.message || err.message || 'Failed to dispatch outbound call');
    },
  });

  const handleDispatchOutbound = (e) => {
    e.preventDefault();
    setOutboundError(null);
    if (!selectedAgentId || !selectedFromNumberId || !toNumberInput.trim()) {
      setOutboundError('Please fill in all required calling fields');
      return;
    }

    outboundMutation.mutate({
      agentId: selectedAgentId,
      fromNumberId: selectedFromNumberId,
      toNumber: toNumberInput.trim(),
      idempotencyKey: `call_out_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    });
  };

  const overview = analyticsData || {};

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Voice Calls & Telephony</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review live call sessions, conversation transcripts, voice latency, and telephony usage.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/app/calls/numbers">
            <Button variant="secondary" size="sm" leftIcon={Hash}>
              Phone Numbers
            </Button>
          </Link>

          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={PhoneOutgoing}
            onClick={() => {
              setOutboundError(null);
              setOutboundModalOpen(true);
            }}
          >
            Dispatch Outbound Call
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Calls</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <PhoneCall className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{overview.totalCalls || 0}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {overview.directionBreakdown?.inbound || 0} in / {overview.directionBreakdown?.outbound || 0} out
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Answer Rate</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{overview.answerRatePercent || 0}%</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">{overview.completedCalls || 0} successfully connected</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avg Handle Time</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {Math.floor((overview.avgDurationSeconds || 0) / 60)}m {(overview.avgDurationSeconds || 0) % 60}s
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Across completed calls</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Voice Cost</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">${(overview.totalCostUsd || 0).toFixed(2)}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">PSTN, STT, LLM & TTS compute</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by caller or destination number..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={directionFilter}
            onChange={(e) => {
              setDirectionFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Directions</option>
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="active">Active</option>
            <option value="ringing">Ringing</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Calls Table */}
      <CallHistoryTable calls={callsData?.calls || []} isLoading={callsLoading} />

      {/* Outbound Dispatch Modal */}
      {outboundModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  <PhoneOutgoing className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Dispatch Outbound Voice Call</h3>
              </div>
              <button
                type="button"
                onClick={() => setOutboundModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {outboundError && (
              <div className="mb-4 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {outboundError}
              </div>
            )}

            <form onSubmit={handleDispatchOutbound} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Select AI Voice Agent *</label>
                <select
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Select published agent...</option>
                  {(agentsData?.agents || []).map((ag) => (
                    <option key={ag._id} value={ag._id}>
                      {ag.name} (v{ag.activeVersionNumber || 1})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">From Number (Caller ID) *</label>
                <select
                  value={selectedFromNumberId}
                  onChange={(e) => setSelectedFromNumberId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Select provisioned number...</option>
                  {(numbersData?.numbers || []).map((num) => (
                    <option key={num._id} value={num._id}>
                      {num.phoneNumber} ({num.countryCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Destination Phone Number *</label>
                <input
                  type="text"
                  value={toNumberInput}
                  onChange={(e) => setToNumberInput(e.target.value)}
                  placeholder="+14155550199"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Must be in international E.164 format (+1...)</span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setOutboundModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={outboundMutation.isPending}
                  leftIcon={PhoneOutgoing}
                >
                  Dial Number
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CallsPage;
