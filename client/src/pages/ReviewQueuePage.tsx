import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/react';
import { apiFetch } from '../lib/api';
import type { ReviewTaskItem } from '../types/ticket';

const URGENCY_COLORS: Record<string, string> = {
  low: 'bg-green-100 text-green-700',
  medium: 'bg-yellow-100 text-yellow-700',
  critical: 'bg-red-100 text-red-700',
};

const REASON_LABELS: Record<string, string> = {
  low_confidence: 'Low Confidence',
  critical_keyword: 'Critical Keyword',
  needs_clarification: 'Needs Clarification',
  urgent_complaint: 'Urgent Complaint',
};

export default function ReviewQueuePage() {
  const { getToken } = useAuth();
  const [reviews, setReviews] = useState<ReviewTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchReviews = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const result = await apiFetch<{ reviews: ReviewTaskItem[] }>('/api/review', {
        token: token ?? undefined,
      });
      setReviews(result.reviews);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load review queue');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void fetchReviews();
  }, [fetchReviews]);

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    try {
      setProcessingId(id);
      const token = await getToken();
      await apiFetch(`/api/review/${id}/${action}`, {
        method: 'PATCH',
        token: token ?? undefined,
      });
      await fetchReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} review`);
    } finally {
      setProcessingId(null);
    }
  };

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-600 font-medium mb-2">Failed to load review queue</p>
        <p className="text-gray-500 text-sm mb-4">{error}</p>
        <button
          onClick={fetchReviews}
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-8 animate-pulse">
        <div className="h-6 bg-gray-200 rounded w-48 mb-6" />
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-12 text-center">
        <svg
          className="w-12 h-12 text-gray-300 mx-auto mb-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <h3 className="text-lg font-semibold text-gray-900 mb-1">All clear</h3>
        <p className="text-sm text-gray-500">No pending reviews at the moment.</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ticket</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Urgency</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Reason</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Confidence</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Draft Response</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {reviews.map((review) => (
              <tr key={review._id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900 truncate max-w-[200px]">
                    {review.ticketId?.title ?? 'Untitled'}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                      URGENCY_COLORS[review.ticketId?.urgency ?? 'medium'] ?? URGENCY_COLORS.medium
                    }`}
                  >
                    {review.ticketId?.urgency ?? 'medium'}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {REASON_LABELS[review.reason] ?? review.reason}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {(review.confidence * 100).toFixed(0)}%
                </td>
                <td className="px-4 py-3">
                  <p className="text-gray-500 truncate max-w-[250px]">{review.draftResponse}</p>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleAction(review._id, 'approve')}
                      disabled={processingId === review._id}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleAction(review._id, 'reject')}
                      disabled={processingId === review._id}
                      className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                    >
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
