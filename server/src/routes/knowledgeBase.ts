import { Router, Request, Response } from 'express';
import { KnowledgeBase } from '../models/KnowledgeBase';

const router = Router();

function escapeRegex(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// GET /api/knowledge-base — List KB entries for tenant
router.get('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const { category, search, page: pageStr, limit: limitStr } = req.query;

    const page = Math.max(1, parseInt(pageStr as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(limitStr as string, 10) || 50));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { tenantId };

    if (category) filter.category = category;

    if (search) {
      const searchStr = String(search);
      if (searchStr.length > 200) {
        res.status(400).json({ error: 'Search query must be 200 characters or fewer.' });
        return;
      }
      filter.problem = { $regex: escapeRegex(searchStr), $options: 'i' };
    }

    const [entries, total] = await Promise.all([
      KnowledgeBase.find(filter).sort({ useCount: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      KnowledgeBase.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({ entries, total, page, totalPages });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[KnowledgeBase] Error listing entries:', message);
    res.status(500).json({ error: 'Failed to fetch knowledge base entries.' });
  }
});

// GET /api/knowledge-base/:id — Single entry detail
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const entry = await KnowledgeBase.findOne({ _id: req.params.id, tenantId }).lean();

    if (!entry) {
      res.status(404).json({ error: 'Knowledge base entry not found.' });
      return;
    }

    res.json({ entry });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[KnowledgeBase] Error fetching entry:', message);
    res.status(500).json({ error: 'Failed to fetch knowledge base entry.' });
  }
});

// DELETE /api/knowledge-base/:id — Delete entry (must belong to tenant)
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const entry = await KnowledgeBase.findOneAndDelete({ _id: req.params.id, tenantId });

    if (!entry) {
      res.status(404).json({ error: 'Knowledge base entry not found.' });
      return;
    }

    res.json({ message: 'Knowledge base entry deleted.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[KnowledgeBase] Error deleting entry:', message);
    res.status(500).json({ error: 'Failed to delete knowledge base entry.' });
  }
});

export default router;
