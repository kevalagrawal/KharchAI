import { act, render, screen, waitFor, within } from '@testing-library/react';
import AIChatInterface from '../src/components/ai/AIChatInterface';
import BudgetFormModal from '../src/components/budgets/BudgetFormModal';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import ChatWidget from '../src/components/ai/ChatWidget';
import RichText from '../src/components/ai/RichText';
import QuickActions from '../src/components/dashboard/QuickActions';
import { useBodyScrollLock } from '../src/hooks/useBodyScrollLock';
import { MemoryRouter } from 'react-router-dom';
import { DateRangeProvider } from '../src/context/DateRangeContext';

const { transactionTip, chat, createBudget } = vi.hoisted(() => ({ transactionTip: vi.fn(), chat: vi.fn(), createBudget: vi.fn() }));
vi.mock('../src/services', () => ({
  healthService: { check: vi.fn().mockResolvedValue({ aiEnabled: true }) },
  aiService: { chat, summary: vi.fn(), transactionTip },
  budgetService: { create: createBudget, update: vi.fn() },
}));

describe('voice prompt in the chatbot', () => {
  it('turns speech into a question and sends it to the assistant', async () => {
    let instance;
    class FakeRecognition {
      constructor() {
        instance = this;
      }
      start() {}
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    window.webkitSpeechRecognition = FakeRecognition;
    chat.mockResolvedValueOnce({ reply: 'You spent **₹6,200** on food.' });
    const user = userEvent.setup();
    render(<AIChatInterface period={{ startDate: '2026-11-01', endDate: '2026-11-30' }} />);

    await user.click(screen.getByRole('button', { name: 'Speak your question' }));
    expect(screen.getByText(/Listening… speak your question/)).toBeInTheDocument();
    expect(instance.lang).toBe('en-IN');

    // Simulate the browser recognising speech, then the user finishing.
    act(() => {
      instance.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'How much did I spend on food' }], { isFinal: true })] });
      instance.onend();
    });
    expect(chat).toHaveBeenCalledWith(expect.objectContaining({ message: 'How much did I spend on food' }));
    expect(await screen.findByText('₹6,200')).toBeInTheDocument();
    delete window.webkitSpeechRecognition;
  });

  it('disables the mic when the browser has no speech recognition', () => {
    render(<AIChatInterface period={{}} />);
    expect(screen.getByRole('button', { name: 'Speak your question' })).toBeDisabled();
  });
});

describe('"Other" budgets', () => {
  it('lists Other last and requires a description, which is saved with the budget', async () => {
    createBudget.mockResolvedValueOnce({ data: {} });
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(
      <BudgetFormModal
        open
        onClose={vi.fn()}
        month={11}
        year={2026}
        expenseCategories={[
          { id: 'food', name: 'Food & Dining', color: '#f97316' },
          { id: 'other', name: 'Other', color: '#64748b' },
        ]}
        hasOverall
        takenCategoryIds={[]}
        onSaved={onSaved}
      />,
    );
    await user.click(screen.getByLabelText('Budget for'));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Food & Dining', 'Other']);
    await user.click(screen.getByRole('option', { name: 'Other' }));

    await user.type(screen.getByLabelText('Monthly limit'), '1500');
    await user.click(screen.getByRole('button', { name: 'Create budget' }));
    expect(await screen.findByText(/describe what this "Other" budget covers/)).toBeInTheDocument();
    expect(createBudget).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('What is this budget for?'), 'Gym membership');
    await user.click(screen.getByRole('button', { name: 'Create budget' }));
    await waitFor(() =>
      expect(createBudget).toHaveBeenCalledWith({ amount: 1500, month: 11, year: 2026, categoryId: 'other', label: 'Gym membership' }),
    );
  });
});

describe('Quick actions saving tip', () => {
  const txn = { id: 't9', type: 'expense', amount: 1200, description: 'Dinner', category: { name: 'Food & Dining' } };
  const renderBar = (lastAdded) =>
    render(
      <MemoryRouter>
        <QuickActions categories={[{ id: 'c1' }]} onAdd={vi.fn()} onAskAI={vi.fn()} lastAdded={lastAdded} />
      </MemoryRouter>,
    );

  it('shows only the four actions and an idle hint until a transaction is added', () => {
    renderBar(null);
    expect(screen.getAllByRole('button').map((b) => b.textContent.trim())).toEqual(['Add expense', 'Add income', 'Ask KharchAI']);
    expect(screen.getByRole('link', { name: /Set budget/ })).toBeInTheDocument();
    expect(screen.getByText(/Add a transaction to get a quick money-saving tip/)).toBeInTheDocument();
    expect(transactionTip).not.toHaveBeenCalled();
  });

  it('fetches and shows a Groq tip for the newly added transaction, and degrades gracefully', async () => {
    transactionTip.mockResolvedValueOnce({ tip: 'Food is at ₹5,920 this month; cook at home twice a week.' });
    const { rerender } = renderBar(txn);
    expect(transactionTip).toHaveBeenCalledWith('t9');
    expect(await screen.findByText('₹5,920')).toBeInTheDocument();

    transactionTip.mockRejectedValueOnce(new Error('AI busy'));
    rerender(
      <MemoryRouter>
        <QuickActions categories={[{ id: 'c1' }]} onAdd={vi.fn()} onAskAI={vi.fn()} lastAdded={{ ...txn, id: 't10' }} />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Tip unavailable right now: AI busy/)).toBeInTheDocument();
  });
});
vi.mock('../src/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal()),
  useCurrency: () => ({ currency: 'INR', format: (n) => `₹${n}` }),
}));

describe('AI response rendering', () => {
  it('renders structured Markdown from the model as headings, lists, tables and highlighted figures', () => {
    const reply = [
      'You spent **₹28,500** in November.',
      '### Key figures',
      '- **Food & Dining:** ₹6,200 (+51.2%)',
      '- **Rent:** ₹15,000',
      '| Category | This month | Last month |',
      '| --- | --- | --- |',
      '| Food | ₹6,200 | ₹4,100 |',
      '### Suggestions',
      '1. Cook at home twice a week.',
      '<script>alert(1)</script>',
    ].join('\n');
    const { container } = render(<RichText text={reply} />);

    expect(screen.getByText('Key figures')).toBeInTheDocument();
    expect(screen.getByText('Suggestions')).toBeInTheDocument();
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
    expect(container.querySelectorAll('ol li')).toHaveLength(1);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Category', 'This month', 'Last month']);
    expect(within(table).getByText('₹4,100')).toBeInTheDocument();
    expect(screen.getByText('₹28,500').className).toMatch(/bg-brand-50/); // highlighted amount
    expect(screen.getByText('+51.2%')).toBeInTheDocument();
    // raw HTML is shown as text, never executed/injected
    expect(container.querySelector('script')).toBeNull();
  });
});

describe('page scroll lock (mobile chatbot)', () => {
  it('freezes the page while active and restores it afterwards', () => {
    function Locker({ on }) {
      useBodyScrollLock(on);
      return null;
    }
    const { rerender } = render(<Locker on />);
    expect(document.body.style.position).toBe('fixed');
    expect(document.documentElement.style.overflow).toBe('hidden');
    rerender(<Locker on={false} />);
    expect(document.body.style.position).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
  });
});

describe('KharchAI chat widget', () => {
  it('hides the launcher while open, leaving only the panel close button', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return <ChatWidget open={open} onOpenChange={setOpen} />;
    }
    render(
      <DateRangeProvider>
        <Harness />
      </DateRangeProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Open KharchAI assistant' }));
    expect(screen.queryByRole('button', { name: 'Open KharchAI assistant' })).not.toBeInTheDocument();
    // The cursor jumps straight into the question box.
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Your question' })).toHaveFocus());
    // The chat's message area scrolls on its own, without dragging the page.
    expect(screen.getByRole('dialog', { name: 'KharchAI assistant' })).toHaveClass('overscroll-none');
    const closeButtons = screen.getAllByRole('button', { name: /close/i });
    expect(closeButtons).toHaveLength(1);
    await user.click(closeButtons[0]);
    expect(screen.getByRole('button', { name: 'Open KharchAI assistant' })).toBeInTheDocument();
  });
});
