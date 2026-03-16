import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/react';
import { apiFetch } from '../lib/api';
import type { KnowledgeBaseEntry, Category } from '../types/ticket';

const CATEGORIES: (Category | '')[] = ['', 'network', 'hardware', 'software', 'account', 'other'];
const CATEGORY_LABELS: Record<string, string> = {
  '': 'All',
  network: 'Network',
  hardware: 'Hardware',
  software: 'Software',
  account: 'Account',
  other: 'Other',
};

const PAGE_SIZE = 12;

export default function KnowledgeBasePage() {
  const { getToken } = useAuth();

  const [entries, setEntries] = useState<KnowledgeBaseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchEntries = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(PAGE_SIZE));
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category', categoryFilter);

      const result = await apiFetch<{ entries: KnowledgeBaseEntry[]; totalPages: number }>(
        `/api/knowledge-base?${params.toString()}`,
        { token: token ?? undefined }
      );
      setEntries(result.entries ?? []);
      setTotalPages(result.totalPages ?? 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load knowledge base');
    } finally {
      setLoading(false);
    }
  }, [getToken, page, search, categoryFilter]);

  useEffect(() => {
    void fetchEntries();
  }, [fetchEntries]);

  // Debounce search
  const [searchInput, setSearchInput] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  if (error && !loading && entries.length === 0) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-600 font-medium mb-2">Failed to load knowledge base</p>
        <p className="text-gray-500 text-sm mb-4">{error}</p>
        <button onClick={fetchEntries} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search knowledge base..."
            className="w-full bg-white border border-gray-300 rounded-lg pl-10 pr-3 py-2 text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => { setCategoryFilter(cat); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              categoryFilter === cat
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-300'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-600 text-sm">{error}</div>
      )}

      {/* Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 animate-pulse">
              <div className="h-5 bg-gray-200 rounded w-3/4 mb-3" />
              <div className="h-4 bg-gray-200 rounded w-full mb-2" />
              <div className="h-4 bg-gray-200 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-12 text-center">
          <p className="text-gray-400">No knowledge base entries found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {entries.map((entry) => {
            const isExpanded = expandedId === entry._id;
            return (
              <div
                key={entry._id}
                onClick={() => setExpandedId(isExpanded ? null : entry._id)}
                className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-900 line-clamp-2">{entry.problem}</h3>
                  <span className="ml-2 flex-shrink-0 bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded-full capitalize">
                    {entry.category}
                  </span>
                </div>

                <p className="text-xs text-gray-500 mb-2">
                  <span className="text-gray-400">Root cause:</span>{' '}
                  <span className={isExpanded ? '' : 'line-clamp-2'}>{entry.rootCause}</span>
                </p>

                <p className="text-xs text-gray-500 mb-3">
                  <span className="text-gray-400">Resolution:</span>{' '}
                  <span className={isExpanded ? '' : 'line-clamp-2'}>{entry.resolution}</span>
                </p>

                {isExpanded && entry.steps.length > 0 && (
                  <div className="mb-3 border-t border-gray-200 pt-3">
                    <p className="text-xs text-gray-400 mb-1.5">Steps:</p>
                    <ol className="text-xs text-gray-700 space-y-1 list-decimal list-inside">
                      {entry.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {isExpanded && entry.keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3 border-t border-gray-200 pt-3">
                    {entry.keywords.map((kw) => (
                      <span key={kw} className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                        {kw}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span className="bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Used {entry.useCount}x</span>
                  <span>{isExpanded ? 'Click to collapse' : 'Click to expand'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
