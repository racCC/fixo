import { Router, Request, Response } from 'express';
import { runAgentLoop } from '../agent/agentLoop';
import { Ticket } from '../models/Ticket';

const router = Router();

// POST /api/tickets — submit a ticket, run agent, return decision
router.post('/', async (req: Request, res: Response) => {
  const rawTitle = (req.body as { title?: string }).title?.trim();
  const rawDesc = (req.body as { description?: string }).description?.trim();

  if (!rawTitle || !rawDesc) {
    res.status(400).json({ error: 'Title and description are required.' });
    return;
  }

  if (rawTitle.length > 200) {
    res.status(400).json({ error: 'Title must be 200 characters or fewer.' });
    return;
  }

  if (rawDesc.length > 2000) {
    res.status(400).json({ error: 'Description must be 2000 characters or fewer.' });
    return;
  }

  try {
    console.log(`[Agent] Processing ticket: "${rawTitle}"`);
    const result = await runAgentLoop(rawTitle, rawDesc);
    console.log(
      `[Agent] Decision: ${result.action} | Confidence: ${(result.confidence * 100).toFixed(0)}% | Category: ${result.category}`
    );

    const ticket = await Ticket.create({
      title: rawTitle,
      description: rawDesc,
      category: result.category,
      urgency: result.urgency,
      status: result.action === 'resolve' ? 'resolved' : 'escalated',
      action: result.action,
      confidence: result.confidence,
      summary: result.summary,
      reply: result.reply,
      reasoning: result.reasoning,
      resolution: result.resolution,
      escalationReason: result.escalationReason,
      matchedKbIssue: result.matchedKbIssue,
    });

    res.status(201).json({ ticket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Agent] Error:', message);
    res.status(500).json({ error: 'Agent failed to process the ticket.', details: message });
  }
});

// GET /api/tickets — list all past tickets
router.get('/', async (_req: Request, res: Response) => {
  try {
    const tickets = await Ticket.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ tickets });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[DB] Error fetching tickets:', message);
    res.status(500).json({ error: 'Failed to fetch tickets.' });
  }
});

export default router;
