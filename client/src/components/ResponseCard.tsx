import { Ticket, Category, Urgency } from '../types/ticket';

const categoryConfig: Record<Category, { label: string; classes: string }> = {
  network: { label: 'Network', classes: 'bg-blue-500/10 text-blue-400 ring-blue-500/20' },
  hardware: { label: 'Hardware', classes: 'bg-orange-500/10 text-orange-400 ring-orange-500/20' },
  software: { label: 'Software', classes: 'bg-purple-500/10 text-purple-400 ring-purple-500/20' },
  account: { label: 'Account', classes: 'bg-teal-500/10 text-teal-400 ring-teal-500/20' },
};

const urgencyConfig: Record<Urgency, { label: string; classes: string }> = {
  low: { label: 'Low', classes: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20' },
  medium: { label: 'Medium', classes: 'bg-amber-500/10 text-amber-400 ring-amber-500/20' },
  critical: { label: 'Critical', classes: 'bg-red-500/10 text-red-400 ring-red-500/20' },
};

function Badge({ classes, label }: { classes: string; label: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold ring-1 ring-inset ${classes}`}>
      {label}
    </span>
  );
}

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const color = pct >= 75 ? 'from-emerald-500 to-emerald-400' : pct >= 50 ? 'from-amber-500 to-amber-400' : 'from-red-500 to-red-400';

  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-1000 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-sm font-bold tabular-nums text-slate-300 min-w-[3ch] text-right">{pct}%</span>
    </div>
  );
}

interface ResponseCardProps {
  ticket: Ticket;
}

export default function ResponseCard({ ticket }: ResponseCardProps) {
  const isResolved = ticket.action === 'resolve';
  const cat = categoryConfig[ticket.category];
  const urg = urgencyConfig[ticket.urgency];

  return (
    <div
      className={`rounded-2xl overflow-hidden shadow-card animate-fadeIn border
        ${isResolved ? 'border-emerald-500/20' : 'border-amber-500/20'}`}
    >
      {/* Header */}
      <div
        className={`px-6 py-4 flex items-center justify-between border-b
          ${isResolved
            ? 'bg-emerald-500/5 border-emerald-500/10'
            : 'bg-amber-500/5 border-amber-500/10'}`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center
              ${isResolved ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}
          >
            {isResolved ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            )}
          </div>
          <div>
            <p className={`text-sm font-bold ${isResolved ? 'text-emerald-400' : 'text-amber-400'}`}>
              {isResolved ? 'Auto-Resolved' : 'Escalated to Support'}
            </p>
            {ticket.matchedKbIssue && (
              <p className="text-xs text-slate-500 mt-0.5">
                Matched: {ticket.matchedKbIssue}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-1.5 flex-wrap justify-end">
          <Badge {...cat} />
          <Badge {...urg} />
        </div>
      </div>

      {/* Body */}
      <div className="bg-dark-700/50 px-6 py-6 space-y-5">
        {/* Confidence */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Agent Confidence
          </p>
          <ConfidenceBar value={ticket.confidence} />
        </div>

        {/* Reply */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Agent Reply
          </p>
          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
            {ticket.reply}
          </p>
        </div>

        {/* Resolution steps */}
        {isResolved && ticket.resolution && (
          <div className="rounded-xl bg-emerald-500/5 border border-emerald-500/10 px-5 py-4">
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              Resolution Steps
            </p>
            <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
              {ticket.resolution}
            </div>
          </div>
        )}

        {/* Escalation reason */}
        {!isResolved && ticket.escalationReason && (
          <div className="rounded-xl bg-amber-500/5 border border-amber-500/10 px-5 py-4">
            <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              Escalation Reason
            </p>
            <p className="text-sm text-amber-300/80 leading-relaxed">{ticket.escalationReason}</p>
          </div>
        )}

        {/* Reasoning */}
        <div className="rounded-xl bg-white/[0.02] border border-white/5 px-5 py-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.464 5.05l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14c.015-.34.208-.646.477-.859a4 4 0 10-4.954 0c.27.213.462.519.476.859h4.002z" />
            </svg>
            Agent Reasoning
          </p>
          <p className="text-sm text-slate-400 leading-relaxed">{ticket.reasoning}</p>
        </div>
      </div>
    </div>
  );
}
