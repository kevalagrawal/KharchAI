import { z } from 'zod';
import { throwIfError } from '../utils/supabaseError.js';
import { buildFinancialContext } from './ai/financialContext.js';
import { assertAiConfigured, completeJson, completeText } from './ai/groqClient.js';
import {
  baseSystemPrompt,
  CATEGORIZE_SYSTEM_PROMPT,
  CHAT_TASK,
  contextMessage,
  RECOMMENDATIONS_TASK,
  SUMMARY_TASK,
} from './ai/prompts.js';
import { getProfile } from './profile.service.js';

const NO_DATA_MESSAGE =
  'There are no transactions yet, so there is nothing to analyse. Add some income and expenses and try again.';

const summarySchema = z.object({
  summary: z.string().min(1),
  unusualExpenses: z.array(z.string()).max(5).catch([]).default([]),
  savingTips: z.array(z.string()).max(6).catch([]).default([]),
});

const recommendationsSchema = z.object({
  recommendations: z
    .array(
      z.object({
        title: z.string().min(1),
        detail: z.string().min(1),
        priority: z.enum(['high', 'medium', 'low']).catch('medium'),
      }),
    )
    .max(8),
  note: z.string().optional().default(''),
});

const categorizeSchema = z.object({
  category: z.string().nullable(),
  confidence: z.enum(['high', 'medium', 'low']).catch('low'),
});

async function loadContext(supabase, user, period) {
  const profile = await getProfile(supabase, user);
  const context = await buildFinancialContext(supabase, user.id, { ...period, currency: profile.currency });
  return { context, currency: profile.currency };
}

export async function generateFinancialSummary(supabase, user, period) {
  assertAiConfigured();
  const { context, currency } = await loadContext(supabase, user, period);
  if (!context.hasData) {
    return { insufficientData: true, message: NO_DATA_MESSAGE, summary: null, unusualExpenses: [], savingTips: [], highestCategory: null, period: context.focus };
  }

  const result = await completeJson({
    schema: summarySchema,
    messages: [
      { role: 'system', content: `${baseSystemPrompt(currency)}\n${SUMMARY_TASK}` },
      { role: 'user', content: contextMessage(context.data, `Summarise: ${context.focus.label}.`) },
    ],
  });
  return {
    insufficientData: false,
    ...result,
    // Taken from the database (not the model) so the figure is always exact.
    highestCategory: context.highestCategory,
    period: context.focus,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateRecommendations(supabase, user, period) {
  assertAiConfigured();
  const { context, currency } = await loadContext(supabase, user, period);
  if (!context.hasData) {
    return { insufficientData: true, message: NO_DATA_MESSAGE, recommendations: [], note: '', period: context.focus };
  }

  const result = await completeJson({
    schema: recommendationsSchema,
    messages: [
      { role: 'system', content: `${baseSystemPrompt(currency)}\n${RECOMMENDATIONS_TASK}` },
      { role: 'user', content: contextMessage(context.data, 'Give your recommendations.') },
    ],
  });
  return { insufficientData: false, ...result, period: context.focus, generatedAt: new Date().toISOString() };
}

export async function chat(supabase, user, { message, history, ...period }) {
  assertAiConfigured();
  const { context, currency } = await loadContext(supabase, user, period);

  const reply = await completeText({
    messages: [
      { role: 'system', content: `${baseSystemPrompt(currency)}\n${CHAT_TASK}\n\n${contextMessage(context.data, '')}` },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: message },
    ],
  });
  return { reply: reply.slice(0, 6000), period: context.focus, generatedAt: new Date().toISOString() };
}

export async function categorizeExpense(supabase, { description, type }) {
  assertAiConfigured();
  const { data: categories, error } = await supabase
    .from('categories')
    .select('id, name, type, icon, color')
    .eq('type', type)
    .order('name');
  throwIfError(error, 'Failed to load categories');
  if (!categories.length) return { suggestion: null };

  const result = await completeJson({
    schema: categorizeSchema,
    temperature: 0,
    maxTokens: 500,
    messages: [
      { role: 'system', content: CATEGORIZE_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Transaction type: ${type}\nDescription: ${JSON.stringify(description)}\nCategories:\n${categories
          .map((c) => `- ${c.name}`)
          .join('\n')}`,
      },
    ],
  });
  const match = result.category
    ? categories.find((c) => c.name.toLowerCase() === result.category.trim().toLowerCase())
    : null;

  return {
    suggestion: match
      ? { categoryId: match.id, name: match.name, icon: match.icon, color: match.color, confidence: result.confidence }
      : null,
  };
}
