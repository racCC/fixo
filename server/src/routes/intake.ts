import { Router, Request, Response } from 'express';
import { requireApiKey, requireAuth } from '../middleware/auth';
import { runPipeline } from '../agent/pipeline';

const router = Router();

// POST /api/intake — External ticket intake (API key auth)
router.post('/intake', requireApiKey, async (req: Request, res: Response) => {
  try {
    const { title, description, source } = req.body as {
      title?: string;
      description?: string;
      source?: string;
    };

    if (!title?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }

    if (title.length > 200) {
      res.status(400).json({ error: 'Title must be 200 characters or fewer.' });
      return;
    }

    if (description.length > 2000) {
      res.status(400).json({ error: 'Description must be 2000 characters or fewer.' });
      return;
    }

    const VALID_SOURCES = ['web', 'api', 'email'];
    if (source !== undefined && !VALID_SOURCES.includes(source)) {
      res.status(400).json({ error: `Invalid source. Must be one of: ${VALID_SOURCES.join(', ')}` });
      return;
    }

    const tenantId = req.auth!.tenantId.toString();

    console.log(`[Intake] Processing external ticket: "${title}" for tenant ${tenantId}`);

    const result = await runPipeline({
      title: title.trim(),
      description: description.trim(),
      tenantId,
      source: source ?? 'api',
    });

    res.status(201).json({ ticket: result.ticket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Intake] Error processing intake:', message);
    res.status(500).json({ error: 'Failed to process ticket intake.', details: message });
  }
});

// POST /api/simulate-email — Email simulation (requires auth)
router.post('/simulate-email', requireAuth, async (req: Request, res: Response) => {
  try {
    const { from, subject, body } = req.body as {
      from?: string;
      subject?: string;
      body?: string;
    };

    if (!from?.trim() || !subject?.trim() || !body?.trim()) {
      res.status(400).json({ error: 'from, subject, and body are required.' });
      return;
    }

    const tenantId = req.auth!.tenantId.toString();
    const description = `${body.trim()}\nFrom: ${from.trim()}`;

    console.log(`[Intake] Simulating email ticket: "${subject}" from ${from}`);

    const result = await runPipeline({
      title: subject.trim(),
      description,
      tenantId,
      source: 'email',
    });

    res.status(201).json({ ticket: result.ticket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Intake] Error simulating email:', message);
    res.status(500).json({ error: 'Failed to simulate email ticket.', details: message });
  }
});

export default router;
