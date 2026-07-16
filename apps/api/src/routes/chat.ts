import { Router } from "express";
import { z } from "zod";
import { chatTurn } from "../modules/chatAssistant/index.js";
import { optionalAuth } from "../modules/auth/middleware.js";

const router = Router();

const ChatSchema = z.object({
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) }))
    .min(1)
    .max(40),
});

router.post("/", optionalAuth, async (req, res, next) => {
  try {
    const parsed = ChatSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
    const response = await chatTurn(parsed.data.history);
    res.json(response);
  } catch (err) {
    next(err);
  }
});

export default router;
