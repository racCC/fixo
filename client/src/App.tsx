import { useState, useEffect, FormEvent, useCallback } from 'react';
import { Ticket, DemoTicket } from './types/ticket';
import TicketForm from './components/TicketForm';
import ResponseCard from './components/ResponseCard';
import TicketHistory from './components/TicketHistory';
import DemoButtons from './components/DemoButtons';

const API_BASE = '/api';

export default function App() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [latestTicket, setLatestTicket] = useState<Ticket | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isFetchingHistory, setIsFetchingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTickets = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/tickets`);
      const data = (await res.json()) as { tickets: Ticket[] };
      setTickets(data.tickets ?? []);
    } catch {
      // silently fail for history
    } finally {
      setIsFetchingHistory(false);
    }
  }, []);

  useEffect(() => {
    void fetchTickets();
  }, [fetchTickets]);

  const handleDemoSelect = (demo: DemoTicket) => {
    setTitle(demo.title);
    setDescription(demo.description);
    setLatestTicket(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    setIsSubmitting(true);
    setLatestTicket(null);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), description: description.trim() }),
      });

      const data = (await res.json()) as { ticket?: Ticket; error?: string };

      if (!res.ok) {
        throw new Error(data.error ?? `Server error: ${res.status}`);
      }

      if (data.ticket) {
        setLatestTicket(data.ticket);
        setTickets((prev) => [data.ticket!, ...prev]);
        setTitle('');
        setDescription('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-900">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-dark-800/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="Fixo" className="w-9 h-9 rounded-lg" />
            <div>
              <h1 className="text-lg font-bold text-white leading-none tracking-tight">Fixo</h1>
              <p className="text-xs text-slate-500 leading-none mt-1">AI-Powered Ticket Triage</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/5 rounded-full px-3.5 py-1.5 border border-white/10">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <span className="text-xs text-slate-400 font-medium">Agent online</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 bg-gradient-to-b from-violet-600/5 via-transparent to-transparent" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-12 pb-10 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            AI-Powered IT Ticket <span className="text-gradient">Triage</span>
          </h2>
          <p className="mt-3 text-base text-slate-400 max-w-lg mx-auto leading-relaxed">
            Submit a support ticket and let our AI agent classify, resolve, or escalate it automatically.
          </p>
          <div className="mt-6">
            <DemoButtons onSelect={handleDemoSelect} />
          </div>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Ticket form */}
        <section className="bg-dark-700/50 rounded-2xl border border-white/5 shadow-card p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5 text-violet-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-white">Submit a Support Ticket</h2>
          </div>
          <TicketForm
            title={title}
            description={description}
            isLoading={isSubmitting}
            onTitleChange={setTitle}
            onDescriptionChange={setDescription}
            onSubmit={handleSubmit}
          />
        </section>

        {/* Processing indicator */}
        {isSubmitting && (
          <div className="animate-fadeIn rounded-2xl border border-violet-500/20 bg-violet-500/5 px-6 py-6 shadow-glow-purple">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                <svg
                  className="animate-spin h-5 w-5 text-violet-400"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-violet-300">AI agent is triaging your ticket</p>
                <p className="text-xs text-slate-500 mt-0.5">This usually takes a few seconds...</p>
              </div>
            </div>
            <div className="space-y-2.5 pl-[52px]">
              {['Classifying issue category & urgency', 'Searching knowledge base for resolutions', 'Making triage decision'].map(
                (step, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <div className="w-5 h-5 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulseGlow"
                        style={{ animationDelay: `${i * 0.4}s` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 font-medium">{step}</p>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="animate-scaleIn rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-red-400">Failed to process ticket</p>
              <p className="text-xs text-red-400/70 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Agent response */}
        {latestTicket && !isSubmitting && (
          <section className="animate-slideUp">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-violet-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-white">Agent Response</h2>
            </div>
            <ResponseCard ticket={latestTicket} />
          </section>
        )}

        {/* Ticket history */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-white">Ticket History</h2>
            </div>
            {tickets.length > 0 && (
              <span className="text-xs text-slate-500 bg-white/5 px-2.5 py-1 rounded-full font-medium border border-white/5">
                {tickets.length} ticket{tickets.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <TicketHistory tickets={tickets} isLoading={isFetchingHistory} />
        </section>
      </main>

      <footer className="max-w-4xl mx-auto px-4 sm:px-6 py-8 mt-4">
        <div className="border-t border-white/5 pt-6 text-center">
          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-500">Fixo</span> &middot; AI-Powered IT Support Triage
          </p>
        </div>
      </footer>
    </div>
  );
}
