import { FormEvent } from 'react';

interface TicketFormProps {
  title: string;
  description: string;
  isLoading: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export default function TicketForm({
  title,
  description,
  isLoading,
  onTitleChange,
  onDescriptionChange,
  onSubmit,
}: TicketFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="title" className="block text-sm font-medium text-slate-300 mb-1.5">
          Issue Title
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="e.g. Cannot connect to office WiFi"
          maxLength={200}
          required
          disabled={isLoading}
          className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white
            placeholder:text-slate-600 text-sm
            focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500/50
            disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
        />
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-slate-300 mb-1.5">
          Description
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Describe the issue in detail — what happened, when it started, what you've already tried..."
          rows={4}
          maxLength={2000}
          required
          disabled={isLoading}
          className="w-full px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white
            placeholder:text-slate-600 text-sm resize-none
            focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500/50
            disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
        />
        <div className="mt-1.5 flex justify-end">
          <span className={`text-xs tabular-nums ${description.length > 1800 ? 'text-amber-400' : 'text-slate-600'}`}>
            {description.length}/2000
          </span>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !title.trim() || !description.trim()}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl
          bg-violet-600 hover:bg-violet-500 active:bg-violet-700
          text-white text-sm font-semibold
          disabled:bg-white/5 disabled:text-slate-600 disabled:cursor-not-allowed
          transition-all duration-200 shadow-lg shadow-violet-600/20
          disabled:shadow-none"
      >
        {isLoading ? (
          <>
            <svg
              className="animate-spin h-4 w-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Agent is processing...
          </>
        ) : (
          <>
            Submit Ticket
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </>
        )}
      </button>
    </form>
  );
}
