import { Router, Request, Response } from 'express';
import { runPipeline } from '../agent/pipeline';
import { Ticket } from '../models/Ticket';
import { User } from '../models/User';

const router = Router();

// POST /api/tickets — Submit new ticket (requires auth)
router.post('/', async (req: Request, res: Response) => {
  try {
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

    const tenantId = req.auth!.tenantId.toString();

    console.log(`[Tickets] Processing ticket: "${rawTitle}" for tenant ${tenantId}`);

    const result = await runPipeline({
      title: rawTitle,
      description: rawDesc,
      tenantId,
      source: 'web',
    });

    res.status(201).json({ ticket: result.ticket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Tickets] Error creating ticket:', message);
    res.status(500).json({ error: 'Failed to create ticket.', details: message });
  }
});

// GET /api/tickets — List tickets for tenant (requires auth)
router.get('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const { status, urgency, category, assignedTo, page: pageStr, limit: limitStr } = req.query;

    const page = Math.max(1, parseInt(pageStr as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(limitStr as string, 10) || 50));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { tenantId };

    if (status) filter.status = status;
    if (urgency) filter.urgency = urgency;
    if (category) filter.category = category;
    if (assignedTo) filter.assignedTo = assignedTo;

    const [tickets, total] = await Promise.all([
      Ticket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Ticket.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({ tickets, total, page, totalPages });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Tickets] Error listing tickets:', message);
    res.status(500).json({ error: 'Failed to fetch tickets.' });
  }
});

// GET /api/tickets/:id — Get single ticket detail (requires auth)
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const ticket = await Ticket.findOne({ _id: req.params.id, tenantId })
      .populate('assignedTo', 'name email')
      .lean();

    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }

    res.json({ ticket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Tickets] Error fetching ticket:', message);
    res.status(500).json({ error: 'Failed to fetch ticket.' });
  }
});

// PATCH /api/tickets/:id — Update ticket (requires auth, for manual updates)
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const { status, assignedTo, urgency } = req.body as {
      status?: string;
      assignedTo?: string;
      urgency?: string;
    };

    const update: Record<string, unknown> = {};
    if (status !== undefined) update.status = status;
    if (assignedTo !== undefined) update.assignedTo = assignedTo;
    if (urgency !== undefined) update.urgency = urgency;

    if (Object.keys(update).length === 0) {
      res.status(400).json({ error: 'No valid fields to update.' });
      return;
    }

    // If status is being set to resolved, record resolvedAt and decrement assignee's load
    if (status === 'resolved') {
      update.resolvedAt = new Date();

      // Decrement the assigned technician's currentLoad
      const existingTicket = await Ticket.findOne({ _id: req.params.id, tenantId }).lean();
      if (existingTicket?.assignedTo && existingTicket.status !== 'resolved') {
        await User.updateOne(
          { _id: existingTicket.assignedTo, currentLoad: { $gt: 0 } },
          { $inc: { currentLoad: -1 } }
        );
      }
    }

    const ticket = await Ticket.findOneAndUpdate(
      { _id: req.params.id, tenantId },
      { $set: update },
      { new: true, runValidators: true }
    ).lean();

    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }

    res.json({ ticket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Tickets] Error updating ticket:', message);
    res.status(500).json({ error: 'Failed to update ticket.' });
  }
});

export default router;
