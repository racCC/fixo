import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { apiFetch } from '../lib/api';
import type { Ticket, TicketStatus, Urgency, AgentChainEntry } from '../types/ticket';

const STATUS_COLORS: Record<TicketStatus, string> = {
  open: 'bg-gray-100 text-gray-600',
  'in-progress': 'bg-blue-50 text-blue-700',
  queued: 'bg-amber-50 text-amber-700',
  resolved: 'bg-green-50 text-green-700',
  escalated: 'bg-red-50 text-red-700',
};

const URGENCY_COLORS: Record<Urgency, string> = {
  low: 'bg-green-50 text-green-700',
  medium: 'bg-amber-50 text-amber-700',
  critical: 'bg-red-50 text-red-700',
};

const AGENT_META: Record<string, { label: string; color: string; icon: string }> = {
  triage: { label: 'Triage Agent', color: 'blue', icon: '1' },
  dispatch: { label: 'Dispatch Agent', color: 'purple', icon: '2' },
  resolution: { label: 'Resolution Agent', color: 'green', icon: '3' },
  documentation: { label: 'Documentation Agent', color: 'amber', icon: '4' },
  qa: { label: 'QA Agent', color: 'rose', icon: '5' },
};

function getAgentKey(agentName: string): string {
  const lower = agentName.toLowerCase();
  if (lower.includes('triage')) return 'triage';
  if (lower.includes('dispatch')) return 'dispatch';
  if (lower.includes('resolution')) return 'resolution';
  if (lower.includes('documentation') || lower.includes('doc')) return 'documentation';
  if (lower.includes('qa') || lower.includes('quality')) return 'qa';
  return 'triage';
}

function QAScoreBar({ label, value }: { label: string; value: number }) {
  const maxScore = 10;
  const pct = (value / maxScore) * 100;
  const color = value >= 7 ? 'bg-green-500' : value >= 4 ? 'bg-amber-500' : 'bg-red-500';
  const textColor = value >= 7 ? 'text-green-700' : value >= 4 ? 'text-amber-700' : 'text-red-700';

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-500">{label}</span>
        <span className={`text-xs font-medium ${textColor}`}>{value}/{maxScore}</span>
      </div>
      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function AgentStep({ entry, index }: { entry: AgentChainEntry; index: number }) {
  const key = getAgentKey(entry.agent);
  const meta = AGENT_META[key] ?? AGENT_META.triage;
  const output = entry.output as Record<string, unknown>;

  const colorClasses: Record<string, { badge: string; circle: string }> = {
    blue: {
      badge: 'bg-blue-50 text-blue-700',
      circle: 'bg-white border-blue-400 text-blue-700',
    },
    purple: {
      badge: 'bg-purple-50 text-purple-700',
      circle: 'bg-white border-purple-400 text-purple-700',
    },
    green: {
      badge: 'bg-green-50 text-green-700',
      circle: 'bg-white border-green-400 text-green-700',
    },
    amber: {
      badge: 'bg-amber-50 text-amber-700',
      circle: 'bg-white border-amber-400 text-amber-700',
    },
    rose: {
      badge: 'bg-rose-50 text-rose-700',
      circle: 'bg-white border-rose-400 text-rose-700',
    },
  };

  const colors = colorClasses[meta.color] ?? colorClasses.blue;

  const renderOutputFields = () => {
    return Object.entries(output).map(([k, v]) => {
      if (v === null || v === undefined) return null;
      const displayValue = typeof v === 'object' ? JSON.stringify(v, null, 2) : String(v);
      return (
        <div key={k} className="mb-2">
          <span className="text-xs text-gray-400 capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</span>
          <p className="text-sm text-gray-700 mt-0.5 whitespace-pre-wrap break-words">{displayValue}</p>
        </div>
      );
    });
  };

  return (
    <div className="flex gap-4">
      {/* Step indicator */}
      <div className="flex flex-col items-center flex-shrink-0">
        <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-sm font-bold ${colors.circle}`}>
          {index + 1}
        </div>
        <div className="w-px flex-1 bg-gray-200 mt-2" />
      </div>

      {/* Content */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 flex-1 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colors.badge}`}>
            {meta.label}
          </span>
          <span className="text-xs text-gray-400">
            {new Date(entry.executedAt).toLocaleTimeString()}
          </span>
        </div>
        <div className="space-y-1">{renderOutputFields()}</div>
      </div>
    </div>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  const fetchTicket = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const result = await apiFetch<{ ticket: Ticket }>(`/api/tickets/${id}`, {
        token: token ?? undefined,
      });
      setTicket(result.ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ticket');
    } finally {
      setLoading(false);
    }
  }, [id, getToken]);

  useEffect(() => {
    void fetchTicket();
  }, [fetchTicket]);

  const handleResolve = async () => {
    if (!id || !ticket) return;
    setResolving(true);
    try {
      const token = await getToken();
      const result = await apiFetch<{ ticket: Ticket }>(`/api/tickets/${id}`, {
        method: 'PATCH',
        token: token ?? undefined,
        body: JSON.stringify({ status: 'resolved' }),
      });
      setTicket(result.ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve ticket');
    } finally {
      setResolving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-gray-200 rounded-xl h-64" />
          <div className="bg-white border border-gray-200 rounded-xl h-96" />
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-600 font-medium mb-2">Failed to load ticket</p>
        <p className="text-gray-500 text-sm mb-4">{error ?? 'Ticket not found'}</p>
        <div className="flex items-center justify-center gap-3">
          <button onClick={() => navigate('/tickets')} className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg px-4 py-2 text-sm">
            Back to Tickets
          </button>
          <button onClick={fetchTicket} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const assignedName =
    !ticket.assignedTo
      ? 'Unassigned'
      : typeof ticket.assignedTo === 'string'
        ? ticket.assignedTo
        : ticket.assignedTo.name;

  return (
    <div className="space-y-6">
      {/* Back button */}
      <button
        onClick={() => navigate('/tickets')}
        className="text-sm text-gray-400 hover:text-gray-700 flex items-center gap-1 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
        </svg>
        Back to Tickets
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Ticket Info */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">{ticket.title}</h2>
            <p className="text-sm text-gray-600 mb-6 whitespace-pre-wrap">{ticket.description}</p>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Status</span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[ticket.status]}`}>
                  {ticket.status}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Urgency</span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${URGENCY_COLORS[ticket.urgency]}`}>
                  {ticket.urgency}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Category</span>
                <span className="text-sm text-gray-900 capitalize">{ticket.category}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Assigned To</span>
                <span className="text-sm text-gray-900">{assignedName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Confidence</span>
                <span className="text-sm text-gray-900">{(ticket.confidence * 100).toFixed(0)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Created</span>
                <span className="text-sm text-gray-900">{new Date(ticket.createdAt).toLocaleString()}</span>
              </div>
              {ticket.resolvedAt && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Resolved</span>
                  <span className="text-sm text-gray-900">{new Date(ticket.resolvedAt).toLocaleString()}</span>
                </div>
              )}
            </div>

            {ticket.status !== 'resolved' && (
              <button
                onClick={handleResolve}
                disabled={resolving}
                className="mt-5 w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
              >
                {resolving ? 'Resolving…' : 'Mark as Resolved'}
              </button>
            )}
          </div>

          {/* Reply */}
          {ticket.reply && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">AI Reply</h3>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{ticket.reply}</p>
            </div>
          )}

          {/* Resolution */}
          {ticket.resolution && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-6">
              <h3 className="text-sm font-semibold text-green-700 mb-2">Resolution</h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.resolution}</p>
            </div>
          )}

          {/* Escalation reason */}
          {ticket.escalationReason && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6">
              <h3 className="text-sm font-semibold text-red-700 mb-2">Escalation Reason</h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.escalationReason}</p>
            </div>
          )}

          {/* QA Scores */}
          {ticket.qaScore && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">QA Scores</h3>
              <div className="space-y-3">
                <QAScoreBar label="Response Time" value={ticket.qaScore.responseTime} />
                <QAScoreBar label="Resolution Quality" value={ticket.qaScore.resolutionQuality} />
                <QAScoreBar label="Communication Clarity" value={ticket.qaScore.communicationClarity} />
                <QAScoreBar label="Overall" value={ticket.qaScore.overall} />
              </div>
              {ticket.qaScore.notes && (
                <p className="text-xs text-gray-400 mt-3 border-t border-gray-200 pt-3">{ticket.qaScore.notes}</p>
              )}
            </div>
          )}
        </div>

        {/* Right: Agent Chain Timeline */}
        <div className="lg:col-span-3">
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-6">Agent Chain Timeline</h3>
            {ticket.agentChain && ticket.agentChain.length > 0 ? (
              <div>
                {ticket.agentChain.map((entry, i) => (
                  <AgentStep key={i} entry={entry} index={i} />
                ))}
              </div>
            ) : (
              <p className="text-gray-400 text-sm text-center py-8">No agent chain data available</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
