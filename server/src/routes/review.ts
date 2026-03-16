import { Router, Request, Response } from 'express';
import { ReviewTask } from '../models/ReviewTask';
import { Ticket } from '../models/Ticket';

const router = Router();

// GET /api/review — List pending review tasks for tenant
router.get('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const reviews = await ReviewTask.find({ tenantId, status: 'pending' })
      .populate('ticketId', 'title description status urgency')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ reviews });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Review] Error listing review tasks:', message);
    res.status(500).json({ error: 'Failed to fetch review tasks.' });
  }
});

// PATCH /api/review/:id/approve — Approve a review task
router.patch('/:id/approve', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const clerkUserId = req.auth!.userId;

    const review = await ReviewTask.findOneAndUpdate(
      { _id: req.params.id, tenantId, status: 'pending' },
      {
        $set: {
          status: 'approved',
          reviewedAt: new Date(),
          reviewedBy: clerkUserId,
        },
      },
      { new: true }
    );

    if (!review) {
      res.status(404).json({ error: 'Review task not found or already processed.' });
      return;
    }

    // Update the linked ticket: set status to resolved and apply the draft response
    await Ticket.findOneAndUpdate({ _id: review.ticketId, tenantId }, {
      $set: {
        status: 'resolved',
        reply: review.draftResponse,
        resolvedAt: new Date(),
      },
    });

    res.json({ review });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Review] Error approving review task:', message);
    res.status(500).json({ error: 'Failed to approve review task.' });
  }
});

// PATCH /api/review/:id/reject — Reject a review task
router.patch('/:id/reject', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const clerkUserId = req.auth!.userId;

    const review = await ReviewTask.findOneAndUpdate(
      { _id: req.params.id, tenantId, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          reviewedAt: new Date(),
          reviewedBy: clerkUserId,
        },
      },
      { new: true }
    );

    if (!review) {
      res.status(404).json({ error: 'Review task not found or already processed.' });
      return;
    }

    // Update the linked ticket: set status back to escalated
    await Ticket.findOneAndUpdate({ _id: review.ticketId, tenantId }, {
      $set: { status: 'escalated' },
    });

    res.json({ review });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Review] Error rejecting review task:', message);
    res.status(500).json({ error: 'Failed to reject review task.' });
  }
});

export default router;
