import { useState, useEffect, useCallback, FormEvent } from 'react';
import { useAuth } from '@clerk/react';
import { apiFetch } from '../lib/api';
import type { Technician } from '../types/ticket';

const AVAILABLE_SKILLS = ['network', 'hardware', 'software', 'account', 'security', 'cloud', 'database'];

export default function TechniciansPage() {
  const { getToken } = useAuth();

  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formSkills, setFormSkills] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchTechnicians = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const result = await apiFetch<{ technicians: Technician[] }>('/api/technicians', {
        token: token ?? undefined,
      });
      setTechnicians(result.technicians ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load technicians');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void fetchTechnicians();
  }, [fetchTechnicians]);

  const openAddModal = () => {
    setEditingId(null);
    setFormName('');
    setFormEmail('');
    setFormSkills([]);
    setShowModal(true);
  };

  const openEditModal = (tech: Technician) => {
    setEditingId(tech._id);
    setFormName(tech.name);
    setFormEmail(tech.email);
    setFormSkills(tech.skills);
    setShowModal(true);
  };

  const toggleSkill = (skill: string) => {
    setFormSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) return;

    try {
      setSubmitting(true);
      const token = await getToken();
      const body = JSON.stringify({
        name: formName.trim(),
        email: formEmail.trim(),
        skills: formSkills,
      });

      if (editingId) {
        await apiFetch(`/api/technicians/${editingId}`, {
          method: 'PATCH',
          token: token ?? undefined,
          body,
        });
      } else {
        await apiFetch('/api/technicians', {
          method: 'POST',
          token: token ?? undefined,
          body,
        });
      }

      setShowModal(false);
      void fetchTechnicians();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save technician');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (tech: Technician) => {
    try {
      const token = await getToken();
      await apiFetch(`/api/technicians/${tech._id}`, {
        method: 'PATCH',
        token: token ?? undefined,
        body: JSON.stringify({ isActive: !tech.isActive }),
      });
      void fetchTechnicians();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update technician');
    }
  };

  if (error && !loading && technicians.length === 0) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-600 font-medium mb-2">Failed to load technicians</p>
        <p className="text-gray-500 text-sm mb-4">{error}</p>
        <button onClick={fetchTechnicians} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{technicians.length} technician{technicians.length !== 1 ? 's' : ''}</p>
        <button
          onClick={openAddModal}
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
        >
          + Add Technician
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 animate-pulse">
              <div className="h-5 bg-gray-200 rounded w-32 mb-2" />
              <div className="h-4 bg-gray-200 rounded w-40 mb-4" />
              <div className="flex gap-2 mb-3">
                <div className="h-5 bg-gray-200 rounded-full w-16" />
                <div className="h-5 bg-gray-200 rounded-full w-20" />
              </div>
              <div className="h-4 bg-gray-200 rounded w-24" />
            </div>
          ))}
        </div>
      ) : technicians.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-12 text-center">
          <p className="text-gray-400 mb-4">No technicians yet. Add one to get started.</p>
          <button onClick={openAddModal} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm">
            + Add Technician
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {technicians.map((tech) => (
            <div key={tech._id} className="bg-white border border-gray-200 rounded-xl shadow-sm p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="text-gray-900 font-medium">{tech.name}</h3>
                  <p className="text-sm text-gray-500">{tech.email}</p>
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                    tech.isActive
                      ? 'bg-green-50 text-green-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {tech.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {/* Skills */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {tech.skills.map((skill) => (
                  <span key={skill} className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded-full capitalize">
                    {skill}
                  </span>
                ))}
                {tech.skills.length === 0 && <span className="text-xs text-gray-400">No skills</span>}
              </div>

              {/* Load */}
              <p className="text-xs text-gray-500 mb-4">
                Current load: <span className="text-gray-900 font-medium">{tech.currentLoad}</span>
              </p>

              {/* Actions */}
              <div className="flex items-center gap-2 border-t border-gray-200 pt-3">
                <button
                  onClick={() => openEditModal(tech)}
                  className="text-xs text-blue-600 hover:text-blue-700 transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleToggleActive(tech)}
                  className={`text-xs transition-colors ${
                    tech.isActive ? 'text-amber-600 hover:text-amber-700' : 'text-green-600 hover:text-green-700'
                  }`}
                >
                  {tech.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingId ? 'Edit Technician' : 'Add Technician'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Name</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Email</label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-2">Skills</label>
                <div className="flex flex-wrap gap-2">
                  {AVAILABLE_SKILLS.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className={`text-xs px-3 py-1.5 rounded-lg border transition-colors capitalize ${
                        formSkills.includes(skill)
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {skill}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg px-4 py-2 text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
                >
                  {submitting ? 'Saving...' : editingId ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
