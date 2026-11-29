import { Router } from 'express';
import { config } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import aiRoutes from './ai.routes.js';
import analyticsRoutes from './analytics.routes.js';
import authRoutes from './auth.routes.js';
import budgetRoutes from './budget.routes.js';
import categoryRoutes from './category.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import transactionRoutes from './transaction.routes.js';

const router = Router();

// Public
router.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'Smart Expense Tracker API is running',
    data: { status: 'ok', aiEnabled: config.ai.enabled, timestamp: new Date().toISOString() },
  });
});

// Everything below requires a valid Supabase session
router.use(authenticate);
router.use('/auth', authRoutes);
router.use('/transactions', transactionRoutes);
router.use('/categories', categoryRoutes);
router.use('/budgets', budgetRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/ai', aiRoutes);

export default router;
