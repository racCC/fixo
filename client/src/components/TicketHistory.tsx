import { Ticket, Category, Urgency } from '../types/ticket';

const categoryDot: Record<Category, string> = {
  network: 'bg-blue-400',
  hardware: 'bg-orange-400',
  software: 'bg-purple-400',
  account: 'bg-teal-400',
};

const urgencyLabel: Record<Urgency, { label: string; color: string }> = {
  low: { label: 'Low', color: 'text-emerald-400' },
  medium: { label: 'Medium', color: 'text-amber-400' },
  critical: { label: 'Critical', color: 'text-red-400' },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

interface TicketHistoryProps {
  tickets: Ticket[];
  isLoading: boolean;
}

export default function TicketHistory({ tickets, isLoading }: TicketHistoryProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-[72px] rounded-xl bg-white/[0.02] border border-white/5 animate-pulse">
            <div className="flex items-center gap-3 p-4">
              <div className="w-8 h-8 rounded-lg bg-white/5" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-white/5 rounded-md w-2/3" />
                <div className="h-3 bg-white/[0.02] rounded-md w-1/3" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="text-center py-14 bg-white/[0.02] rounded-2xl border border-white/5">
        <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-3">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <p className="text-sm text-slate-400 font-medium">No tickets yet</p>
        <p className="text-xs text-slate-600 mt-0.5">Submit your first ticket above to get started</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {tickets.map((ticket, index) => {
        const isResolved = ticket.action === 'resolve';
        const urg = urgencyLabel[ticket.urgency];
        const pct = Math.round(ticket.confidence * 100);

        return (
          <div
            key={ticket._id}
            className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-white/[0.02] border border-white/5
              hover:bg-white/[0.04] hover:border-white/10 transition-all duration-200 group"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            {/* Status icon */}
            <div
              className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors
                ${isResolved
                  ? 'bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500/15'
                  : 'bg-amber-500/10 text-amber-400 group-hover:bg-amber-500/15'}`}
            >
              {isResolved ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate group-hover:text-white transition-colors">
                {ticket.title}
              </p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${categoryDot[ticket.category]}`} />
                <span className="text-xs text-slate-500 capitalize">{ticket.category}</span>
                <span className="text-slate-700">&middot;</span>
                <span className={`text-xs font-medium ${urg.color}`}>{urg.label}</span>
                <span className="text-slate-700">&middot;</span>
                <span
                  className={`text-xs font-semibold ${isResolved ? 'text-emerald-400' : 'text-amber-400'}`}
                >
                  {isResolved ? 'Resolved' : 'Escalated'}
                </span>
                <span className="text-slate-700">&middot;</span>
                <span className="text-xs text-slate-500 tabular-nums">{pct}%</span>
              </div>
            </div>

            {/* Time */}
            <span className="text-xs text-slate-600 flex-shrink-0 mt-1 tabular-nums">
              {timeAgo(ticket.createdAt)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
