import React, { useState, useEffect } from 'react';
import {
  Users,
  Phone,
  PhoneCall,
  MessageSquare,
  ShieldAlert,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Bot,
  Filter,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import apiClient from '../lib/axios';
import { selectCurrentUser } from '../app/store/slices/authSlice';

const STATUS_BADGES = {
  new: { label: 'New', color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  queued: { label: 'Queued', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  calling: { label: 'Calling...', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20 animate-pulse' },
  connected: { label: 'Connected', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  completed: { label: 'Completed', color: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
  failed: { label: 'Failed', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
  do_not_contact: { label: 'Do Not Contact', color: 'bg-rose-950/80 text-rose-300 border-rose-600/40' },
};

export default function LeadsPage() {
  const user = useSelector(selectCurrentUser);
  const isPrivileged = ['owner', 'admin', 'manager', 'agent'].includes(user?.role);
  const canModify = ['owner', 'admin', 'manager'].includes(user?.role);

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionLoading, setActionLoading] = useState({});
  const [notification, setNotification] = useState(null);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const params = {};
      if (searchTerm) params.search = searchTerm;
      if (statusFilter) params.status = statusFilter;
      const res = await apiClient.get('/leads', { params });
      const items = res?.data?.data?.leads || res?.data?.leads || [];
      setLeads(Array.isArray(items) ? items : []);
    } catch (err) {
      console.error('Failed to fetch leads:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLeads();
  };

  const handleTriggerCall = async (leadId) => {
    setActionLoading((prev) => ({ ...prev, [leadId]: 'calling' }));
    try {
      const idempotencyKey = `manual_call_${leadId}_${Date.now()}`;
      await apiClient.post(
        `/leads/${leadId}/call`,
        {},
        { headers: { 'Idempotency-Key': idempotencyKey } }
      );
      setNotification({ type: 'success', message: 'Outbound AI call initiated successfully!' });
      fetchLeads();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || err.response?.data?.error?.message || 'Failed to initiate call',
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [leadId]: null }));
    }
  };

  const handleSendWhatsApp = async (leadId) => {
    setActionLoading((prev) => ({ ...prev, [leadId]: 'whatsapp' }));
    try {
      const res = await apiClient.post(`/leads/${leadId}/whatsapp`, {});
      const waLink = res.data?.data?.whatsapp?.directWaLink;
      if (waLink) {
        window.open(waLink, '_blank');
      }
      setNotification({ type: 'success', message: 'WhatsApp message dispatched!' });
      fetchLeads();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to dispatch WhatsApp',
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [leadId]: null }));
    }
  };

  const handleToggleDnc = async (leadId, currentStatus) => {
    const newStatus = currentStatus === 'do_not_contact' ? 'new' : 'do_not_contact';
    try {
      await apiClient.patch(`/leads/${leadId}`, { status: newStatus });
      setNotification({
        type: 'success',
        message: newStatus === 'do_not_contact' ? 'Lead added to Do-Not-Contact list' : 'Lead unblocked',
      });
      fetchLeads();
    } catch (err) {
      setNotification({ type: 'error', message: 'Failed to update lead status' });
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="w-7 h-7 text-indigo-400" />
            Speed-to-Lead Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time inbound lead queue, autonomous GSM outbound calling, and automated WhatsApp engagement.
          </p>
        </div>
        <button
          onClick={fetchLeads}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-sm font-medium flex items-center gap-2 transition-all shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Queue
        </button>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            {notification.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {notification.message}
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs opacity-70 hover:opacity-100 font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 bg-slate-900/60 p-3 rounded-2xl border border-slate-800 backdrop-blur-md">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by lead name, phone number, or email..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-all"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="new">New</option>
            <option value="calling">Calling</option>
            <option value="connected">Connected</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="do_not_contact">Do Not Contact</option>
          </select>
        </div>
      </div>

      {/* Leads Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Lead Details</th>
                <th className="py-3.5 px-4 font-semibold">Normalized Phone</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">Assigned Agent</th>
                <th className="py-3.5 px-4 font-semibold">Calls / Last Contact</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                    Loading leads queue...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    No leads found matching your criteria.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const badge = STATUS_BADGES[lead.status] || STATUS_BADGES.new;
                  return (
                    <tr key={lead._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{lead.name}</div>
                        <div className="text-xs text-slate-400">{lead.email || 'No email provided'}</div>
                        <span className="text-[10px] text-indigo-400/80 uppercase tracking-wider mt-0.5 inline-block font-mono">
                          Source: {lead.source}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs text-slate-200">
                        {lead.normalizedPhoneNumber}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {lead.assignedAgentId ? (
                          <div className="flex items-center gap-1.5 text-xs text-indigo-300">
                            <Bot className="w-3.5 h-3.5 text-indigo-400" />
                            <span>{lead.assignedAgentId.name}</span>
                            {lead.assignedAgentVersionId && (
                              <span className="text-[10px] bg-indigo-950 border border-indigo-500/30 px-1 rounded text-indigo-200">
                                v{lead.assignedAgentVersionId.versionNumber}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">Default Bot</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        <div>Calls: <span className="text-white font-medium">{lead.callCount || 0}</span></div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {lead.lastContactedAt ? new Date(lead.lastContactedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Never'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {isPrivileged && (
                          <>
                            <button
                              onClick={() => handleTriggerCall(lead._id)}
                              disabled={lead.status === 'do_not_contact' || actionLoading[lead._id]}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                              title="Call Lead"
                            >
                              <Phone className="w-3.5 h-3.5 inline mr-1" />
                              {actionLoading[lead._id] === 'calling' ? 'Dialing...' : 'Call'}
                            </button>

                            <button
                              onClick={() => handleSendWhatsApp(lead._id)}
                              disabled={actionLoading[lead._id]}
                              className="px-2.5 py-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/40 text-teal-300 border border-teal-500/30 text-xs font-semibold transition-all"
                              title="Send WhatsApp Link"
                            >
                              <MessageSquare className="w-3.5 h-3.5 inline mr-1" />
                              WhatsApp
                            </button>
                          </>
                        )}

                        {canModify && (
                          <button
                            onClick={() => handleToggleDnc(lead._id, lead.status)}
                            className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                              lead.status === 'do_not_contact'
                                ? 'bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border-indigo-500/30'
                                : 'bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border-rose-500/30'
                            }`}
                            title={lead.status === 'do_not_contact' ? 'Unblock Lead' : 'Mark as Do Not Contact'}
                          >
                            <ShieldAlert className="w-3.5 h-3.5 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
