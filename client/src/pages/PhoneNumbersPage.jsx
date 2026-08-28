import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Hash,
  Plus,
  Search,
  CheckCircle,
  AlertCircle,
  Trash2,
  Settings,
  Bot,
  Globe,
  Radio,
  ArrowLeft,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import ErrorState from '../components/ui/ErrorState';
import { telephonyApi } from '../features/telephony/api/telephonyApi';
import { agentApi } from '../features/agents/api/agentApi';
import { COUNTRY_CODES } from '../constants/countryCodes';

export const PhoneNumbersPage = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [provisionModalOpen, setProvisionModalOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState('US');
  const [desiredNumber, setDesiredNumber] = useState('');
  const [assignedAgentId, setAssignedAgentId] = useState('');
  const [recordCalls, setRecordCalls] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Edit Assignment Modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingNumber, setEditingNumber] = useState(null);
  const [editAgentId, setEditAgentId] = useState('');

  // Fetch numbers
  const { data: numbersData, isLoading, isError, error } = useQuery({
    queryKey: ['telephony-numbers', { search }],
    queryFn: () => telephonyApi.listNumbers({ search: search || undefined }),
  });

  // Fetch published agents for assignment
  const { data: agentsData } = useQuery({
    queryKey: ['published-agents-list'],
    queryFn: () => agentApi.listAgents({ limit: 100, status: 'published' }),
  });

  // Provision number mutation
  const provisionMutation = useMutation({
    mutationFn: (payload) => telephonyApi.provisionNumber(payload),
    onSuccess: () => {
      setProvisionModalOpen(false);
      setDesiredNumber('');
      setAssignedAgentId('');
      queryClient.invalidateQueries({ queryKey: ['telephony-numbers'] });
    },
    onError: (err) => {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to provision number');
    },
  });

  // Update assignment mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => telephonyApi.updateNumber(id, payload),
    onSuccess: () => {
      setEditModalOpen(false);
      setEditingNumber(null);
      queryClient.invalidateQueries({ queryKey: ['telephony-numbers'] });
    },
  });

  // Release number mutation
  const releaseMutation = useMutation({
    mutationFn: (id) => telephonyApi.releaseNumber(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telephony-numbers'] });
    },
  });

  const handleProvision = (e) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!desiredNumber.trim()) return;

    provisionMutation.mutate({
      phoneNumber: desiredNumber.trim(),
      countryCode: selectedCountry,
      assignedAgentId: assignedAgentId || null,
      configuration: { recordCalls },
    });
  };

  const handleOpenEdit = (num) => {
    setEditingNumber(num);
    setEditAgentId(num.assignedAgentId?._id || '');
    setEditModalOpen(true);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingNumber) return;

    updateMutation.mutate({
      id: editingNumber._id,
      payload: {
        assignedAgentId: editAgentId || null,
      },
    });
  };

  const numbers = numbersData?.numbers || [];

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/app/calls">
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Virtual Phone Numbers</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Provision worldwide phone numbers and assign them to your AI Voice Agents.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={Plus}
          onClick={() => {
            setErrorMessage(null);
            setProvisionModalOpen(true);
          }}
        >
          Provision New Number
        </Button>
      </div>

      {/* Numbers List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by phone number..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {numbers.length} {numbers.length === 1 ? 'Number' : 'Numbers'} Provisioned
          </span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-slate-400 text-xs">Loading numbers...</div>
        ) : numbers.length === 0 ? (
          <div className="p-12 text-center">
            <Globe className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <h4 className="text-slate-800 font-semibold text-sm">No Phone Numbers</h4>
            <p className="text-slate-500 text-xs mt-1">Click "Provision New Number" to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Phone Number</th>
                  <th className="py-3 px-4">Assigned AI Agent</th>
                  <th className="py-3 px-4">Capabilities</th>
                  <th className="py-3 px-4">Recording</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {numbers.map((num) => (
                  <tr key={num._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 font-mono">{num.phoneNumber}</div>
                      <div className="text-[10px] text-slate-400">{num.countryCode} • {num.provider}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      {num.assignedAgentId ? (
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <Bot className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{num.assignedAgentId.name}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned (Available)</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1">
                        <Badge variant="info" size="sm">Voice</Badge>
                        {num.capabilities?.sms && <Badge variant="neutral" size="sm">SMS</Badge>}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {num.configuration?.recordCalls ? (
                        <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Disabled</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant={num.status === 'assigned' ? 'success' : 'neutral'} size="sm">
                        {num.status}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(num)}
                        className="text-indigo-600 hover:text-indigo-800 font-semibold"
                      >
                        Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Are you sure you want to release ${num.phoneNumber}?`)) {
                            releaseMutation.mutate(num._id);
                          }
                        }}
                        className="text-rose-500 hover:text-rose-700 font-semibold"
                      >
                        Release
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Provisioning Modal */}
      {provisionModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  <Hash className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Provision Phone Number</h3>
              </div>
              <button
                type="button"
                onClick={() => setProvisionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {errorMessage && (
              <div className="mb-4 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleProvision} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Country / Region</label>
                <select
                  value={selectedCountry}
                  onChange={(e) => {
                    const newCode = e.target.value;
                    setSelectedCountry(newCode);
                    const country = COUNTRY_CODES.find((c) => c.code === newCode);
                    if (country && (!desiredNumber || desiredNumber.startsWith('+'))) {
                      setDesiredNumber(country.dial);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-white"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name} ({c.dial})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone Number (E.164 Format) *</label>
                <input
                  type="text"
                  value={desiredNumber}
                  onChange={(e) => setDesiredNumber(e.target.value)}
                  placeholder={
                    selectedCountry === 'US'
                      ? '+12025550199'
                      : (COUNTRY_CODES.find((c) => c.code === selectedCountry)?.dial || '+1') + 'XXXXXXXXXX'
                  }
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Include country dial code (e.g. +91 9876543210 or +1 2025550199)
                </p>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Assign to Agent (Optional)</label>
                <select
                  value={assignedAgentId}
                  onChange={(e) => setAssignedAgentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Leave Unassigned (Available)</option>
                  {(agentsData?.agents || []).map((ag) => (
                    <option key={ag._id} value={ag._id}>
                      {ag.name} (v{ag.activeVersionNumber || 1})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="recordCalls"
                  checked={recordCalls}
                  onChange={(e) => setRecordCalls(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="recordCalls" className="font-medium text-slate-700">
                  Automatically record inbound and outbound calls
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setProvisionModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={provisionMutation.isPending}
                  leftIcon={Plus}
                >
                  Provision Number
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Assignment Modal */}
      {editModalOpen && editingNumber && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-1">Assign AI Agent</h3>
            <p className="text-xs text-slate-500 mb-4">{editingNumber.phoneNumber}</p>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Select AI Voice Agent</label>
                <select
                  value={editAgentId}
                  onChange={(e) => setEditAgentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Unassigned (Available)</option>
                  {(agentsData?.agents || []).map((ag) => (
                    <option key={ag._id} value={ag._id}>
                      {ag.name} (v{ag.activeVersionNumber || 1})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={updateMutation.isPending}
                >
                  Save Assignment
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PhoneNumbersPage;
