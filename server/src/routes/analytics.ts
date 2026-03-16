import { Router, Request, Response } from 'express';
import { Ticket } from '../models/Ticket';
import { KnowledgeBase } from '../models/KnowledgeBase';
import { ReviewTask } from '../models/ReviewTask';
import { Types } from 'mongoose';

const router = Router();

// GET /api/analytics — Dashboard analytics (requires auth)
router.get('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    // Run all aggregations in parallel for efficiency
    const [
      ticketsToday,
      resolvedToday,
      avgResolutionTimeResult,
      openEscalations,
      ticketsByCategory,
      resolutionOverTime,
      avgConfidenceResult,
      totalTickets,
      totalEscalated,
      topRecurringIssues,
      pendingReviews,
    ] = await Promise.all([
      // Tickets created today
      Ticket.countDocuments({
        tenantId,
        createdAt: { $gte: todayStart },
      }),

      // Tickets resolved today
      Ticket.countDocuments({
        tenantId,
        status: 'resolved',
        resolvedAt: { $gte: todayStart },
      }),

      // Average resolution time (in minutes)
      Ticket.aggregate([
        {
          $match: {
            tenantId: new Types.ObjectId(tenantId),
            status: 'resolved',
            resolvedAt: { $exists: true },
          },
        },
        {
          $project: {
            resolutionTime: {
              $divide: [
                { $subtract: ['$resolvedAt', '$createdAt'] },
                60000, // milliseconds to minutes
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            avg: { $avg: '$resolutionTime' },
          },
        },
      ]),

      // Open escalations
      Ticket.countDocuments({
        tenantId,
        status: 'escalated',
      }),

      // Tickets by category
      Ticket.aggregate([
        { $match: { tenantId: new Types.ObjectId(tenantId) } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // Resolution over time (last 7 days)
      Ticket.aggregate([
        {
          $match: {
            tenantId: new Types.ObjectId(tenantId),
            createdAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            total: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: '$_id',
            total: 1,
            resolved: 1,
          },
        },
      ]),

      // Average confidence
      Ticket.aggregate([
        {
          $match: {
            tenantId: new Types.ObjectId(tenantId),
            confidence: { $exists: true, $ne: null },
          },
        },
        {
          $group: {
            _id: null,
            avg: { $avg: '$confidence' },
          },
        },
      ]),

      // Total tickets (for escalation rate)
      Ticket.countDocuments({ tenantId }),

      // Total escalated (for escalation rate)
      Ticket.countDocuments({ tenantId, status: 'escalated' }),

      // Top recurring issues from KB
      KnowledgeBase.find({ tenantId })
        .sort({ useCount: -1 })
        .limit(5)
        .select('problem useCount')
        .lean(),

      // Pending review tasks
      ReviewTask.countDocuments({ tenantId, status: 'pending' }),
    ]);

    const avgResolutionTime = avgResolutionTimeResult[0]?.avg
      ? Math.round(avgResolutionTimeResult[0].avg * 100) / 100
      : 0;

    const resolvedPercent =
      ticketsToday > 0
        ? Math.round((resolvedToday / ticketsToday) * 100 * 100) / 100
        : 0;

    const avgConfidence = avgConfidenceResult[0]?.avg
      ? Math.round(avgConfidenceResult[0].avg * 100) / 100
      : 0;

    const escalationRate =
      totalTickets > 0
        ? Math.round((totalEscalated / totalTickets) * 100 * 100) / 100
        : 0;

    res.json({
      ticketsToday,
      resolvedToday,
      resolvedPercent,
      avgResolutionTime,
      openEscalations,
      ticketsByCategory,
      resolutionOverTime,
      avgConfidence,
      escalationRate,
      topRecurringIssues,
      pendingReviews,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Analytics] Error fetching analytics:', message);
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});

export default router;
