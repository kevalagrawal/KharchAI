import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TransactionFilters, { EMPTY_FILTERS } from '../src/components/transactions/TransactionFilters';
import TransactionForm from '../src/components/transactions/TransactionForm';

const categorize = vi.hoisted(() => vi.fn());
vi.mock('../src/services', () => ({ aiService: { categorize } }));

const CATEGORIES = [
  { id: 'c-food', name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#f97316' },
  { id: 'c-transport', name: 'Transportation', type: 'expense', icon: 'car', color: '#3b82f6' },
  { id: 'c-salary', name: 'Salary', type: 'income', icon: 'briefcase', color: '#10b981' },
];

function renderForm(props = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<TransactionForm categories={CATEGORIES} currency="INR" onSubmit={onSubmit} onCancel={vi.fn()} {...props} />);
  return { onSubmit };
}

beforeEach(() => categorize.mockReset());

describe('TransactionForm', () => {
  it('requires amount and category, and rejects non-positive amounts', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(await screen.findByText('Amount is required')).toBeInTheDocument();
    expect(screen.getByText('Choose a category')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Amount'), '-5');
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(await screen.findByText('Amount must be greater than 0')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects more than two decimal places', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText('Amount'), '10.555');
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(await screen.findByText('Use at most 2 decimal places')).toBeInTheDocument();
  });

  it('only offers categories matching the selected type (styled dropdown)', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByLabelText('Category'));
    let names = screen.getAllByRole('option').map((o) => o.textContent);
    expect(names).toEqual(['Food & Dining', 'Transportation']);
    await user.keyboard('{Escape}');
    await user.click(screen.getByText('Income'));
    await user.click(screen.getByLabelText('Category'));
    names = screen.getAllByRole('option').map((o) => o.textContent);
    expect(names).toEqual(['Salary']);
  });

  it('submits a typed payload', async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();
    await user.type(screen.getByLabelText('Amount'), '250.50');
    await user.type(screen.getByLabelText('Description'), '  Lunch  ');
    await user.click(screen.getByLabelText('Category'));
    await user.click(screen.getByRole('option', { name: 'Food & Dining' }));
    // Pick the 20th of the current month from the calendar picker.
    const now = new Date();
    const monthName = now.toLocaleDateString('en-US', { month: 'long' });
    await user.click(screen.getByLabelText('Date'));
    const calendar = screen.getByRole('dialog', { name: 'Transaction date' });
    await user.click(within(calendar).getByRole('button', { name: new RegExp(`${monthName} 20th, ${now.getFullYear()}`) }));
    const expectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-20`;
    expect(screen.getByLabelText('Date')).toHaveTextContent('20');
    // keyboard navigation works too: open, move down to "Cash", pick it
    screen.getByLabelText('Payment method').focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        type: 'expense',
        amount: 250.5,
        categoryId: 'c-food',
        description: 'Lunch',
        transactionDate: expectedDate,
        paymentMethod: 'cash',
      }),
    );
  });

  it('prefills when editing', () => {
    renderForm({
      transaction: { id: 't1', type: 'income', amount: 5000, categoryId: 'c-salary', description: 'Pay', transactionDate: '2026-11-01', paymentMethod: 'bank_transfer' },
    });
    expect(screen.getByLabelText('Amount')).toHaveValue(5000);
    expect(screen.getByLabelText('Category')).toHaveTextContent('Salary');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('applies an AI category suggestion only when the user accepts it', async () => {
    const user = userEvent.setup();
    categorize.mockResolvedValueOnce({ suggestion: { categoryId: 'c-transport', name: 'Transportation', icon: 'car', color: '#3b82f6', confidence: 'high' } });
    renderForm();
    await user.type(screen.getByLabelText('Description'), 'Uber ride');
    await user.click(screen.getByTitle('Suggest a category with AI'));
    expect(categorize).toHaveBeenCalledWith({ description: 'Uber ride', type: 'expense' });
    expect(await screen.findByText('Suggested:')).toBeInTheDocument();
    expect(screen.getByLabelText('Category')).toHaveTextContent('Select a category');
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByLabelText('Category')).toHaveTextContent('Transportation');
  });

  it('keeps working when the AI service fails', async () => {
    const user = userEvent.setup();
    categorize.mockRejectedValueOnce(new Error('AI features are not configured on the server.'));
    renderForm();
    await user.type(screen.getByLabelText('Description'), 'Coffee');
    await user.click(screen.getByTitle('Suggest a category with AI'));
    expect(await screen.findByText(/not configured/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add transaction' })).toBeEnabled();
  });
});

describe('TransactionFilters', () => {
  it('emits filter changes and clears an incompatible category when type changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TransactionFilters filters={{ ...EMPTY_FILTERS, categoryId: 'c-food' }} onChange={onChange} categories={CATEGORIES} />);
    await user.click(screen.getByLabelText('Filter by type'));
    await user.click(screen.getByRole('option', { name: 'Income' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_FILTERS, type: 'income', categoryId: '' });
  });

  it('updates the search term and offers a clear button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TransactionFilters filters={{ ...EMPTY_FILTERS, search: 'rent' }} onChange={onChange} categories={CATEGORIES} />);
    await user.click(screen.getByRole('button', { name: /Clear filters/ }));
    expect(onChange).toHaveBeenCalledWith(EMPTY_FILTERS);
  });
});
