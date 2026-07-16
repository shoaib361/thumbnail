import { Router } from "express";
import { hasDB } from "../config/env.js";
import { requireAuth } from "../modules/auth/middleware.js";
import { getCreditBalance, listLedgerForUser } from "../db/repositories/creditRepository.js";

const router = Router();

router.use((req, res, next) => {
  if (!hasDB()) return res.status(503).json({ error: "Credits are unavailable: DATABASE_URL is not configured" });
  next();
});
router.use(requireAuth);

router.get("/", async (req, res) => {
  const [balance, entries] = await Promise.all([
    getCreditBalance(req.auth!.userId),
    listLedgerForUser(req.auth!.userId),
  ]);
  const totalEarned = entries.filter((e) => e.amount > 0).reduce((sum, e) => sum + e.amount, 0);
  const totalSpent = entries.filter((e) => e.amount < 0).reduce((sum, e) => sum + Math.abs(e.amount), 0);
  res.json({
    balance: { balance, totalEarned, totalSpent },
    ledger: entries.map((e) => ({
      id: e.id,
      userId: e.userId,
      amount: e.amount,
      reason: e.reason,
      note: e.note ?? undefined,
      createdAt: e.createdAt.toISOString(),
    })),
  });
});

export default router;
