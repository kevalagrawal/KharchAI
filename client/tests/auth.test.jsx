import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Landing from '../src/pages/Landing';
import Login from '../src/pages/Login';
import Register from '../src/pages/Register';
import { ProtectedRoute, PublicOnlyRoute } from '../src/routes/ProtectedRoute';

const authState = vi.hoisted(() => ({ current: {} }));
vi.mock('../src/hooks/useAuth', () => ({
  useAuth: () => authState.current,
  useCurrency: () => ({ currency: 'INR', format: (n) => `₹${n}` }),
}));

function setAuth(overrides) {
  authState.current = {
    isAuthenticated: false,
    initializing: false,
    isPasswordRecovery: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    ...overrides,
  };
}

function renderRoutes(initialPath) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<p>Dashboard page</p>} />
        </Route>
        <Route path="/reset-password" element={<p>Reset page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => setAuth());

describe('landing page', () => {
  const renderLanding = () =>
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );

  it('shows the product story with Log in and Sign up for visitors', () => {
    renderLanding();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Know where every rupee goes.');
    expect(screen.getAllByRole('link', { name: 'Log in' })[0]).toHaveAttribute('href', '/login');
    expect(screen.getAllByRole('link', { name: 'Sign up' })[0]).toHaveAttribute('href', '/register');
    for (const section of ['Features', 'How it works', 'Your money data stays yours', 'Questions, answered']) {
      expect(screen.getAllByText(section).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Sample data')).toBeInTheDocument(); // preview figures are labelled
  });

  it('offers "Open dashboard" instead when already signed in', () => {
    setAuth({ isAuthenticated: true });
    renderLanding();
    expect(screen.getAllByRole('link', { name: /Open dashboard/ })[0]).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();
  });
});

describe('route protection', () => {
  it('redirects unauthenticated users to login', () => {
    renderRoutes('/dashboard');
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
  });

  it('lets authenticated users through', () => {
    setAuth({ isAuthenticated: true });
    renderRoutes('/dashboard');
    expect(screen.getByText('Dashboard page')).toBeInTheDocument();
  });

  it('redirects authenticated users away from login', () => {
    setAuth({ isAuthenticated: true });
    renderRoutes('/login');
    expect(screen.getByText('Dashboard page')).toBeInTheDocument();
  });

  it('shows a loader while the session is restored (no premature redirect)', () => {
    setAuth({ initializing: true });
    renderRoutes('/dashboard');
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('sends a password-recovery session to the reset page', () => {
    setAuth({ isAuthenticated: true, isPasswordRecovery: true });
    renderRoutes('/dashboard');
    expect(screen.getByText('Reset page')).toBeInTheDocument();
  });
});

describe('login', () => {
  it('validates required fields and email format', async () => {
    const user = userEvent.setup();
    renderRoutes('/login');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(authState.current.signIn).not.toHaveBeenCalled();
  });

  it('signs in with trimmed email and shows friendly auth errors', async () => {
    const user = userEvent.setup();
    authState.current.signIn.mockRejectedValueOnce(new Error('Invalid login credentials'));
    renderRoutes('/login');
    await user.type(screen.getByLabelText('Email'), '  me@example.com ');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(authState.current.signIn).toHaveBeenCalledWith('me@example.com', 'secret123'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
  });
});

describe('demo account on the login page', () => {
  it('is hidden when no demo account is configured', () => {
    renderRoutes('/login');
    expect(screen.queryByRole('button', { name: 'Use demo account' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('');
  });

  it('pre-fills the form and signs in with one click when configured', async () => {
    vi.stubEnv('VITE_DEMO_EMAIL', 'demo@example.com');
    vi.stubEnv('VITE_DEMO_PASSWORD', 'demo1234x');
    vi.resetModules();
    const { default: DemoLogin } = await import('../src/pages/Login');
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DemoLogin />
      </MemoryRouter>,
    );
    expect(screen.getByText('demo@example.com')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('demo@example.com');
    await user.click(screen.getByRole('button', { name: 'Use demo account' }));
    await waitFor(() => expect(authState.current.signIn).toHaveBeenCalledWith('demo@example.com', 'demo1234x'));
    vi.unstubAllEnvs();
  });
});

describe('registration', () => {
  it('enforces password rules and matching confirmation', async () => {
    const user = userEvent.setup();
    renderRoutes('/register');
    await user.type(screen.getByLabelText('Full name'), 'Asha');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.type(screen.getByLabelText('Confirm password'), 'different');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(authState.current.signUp).not.toHaveBeenCalled();
  });

  it('shows the confirm-email screen when Supabase requires confirmation', async () => {
    const user = userEvent.setup();
    authState.current.signUp.mockResolvedValueOnce({ needsConfirmation: true });
    renderRoutes('/register');
    await user.type(screen.getByLabelText('Full name'), 'Asha Rao');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'goodpass1');
    await user.type(screen.getByLabelText('Confirm password'), 'goodpass1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(authState.current.signUp).toHaveBeenCalledWith({ fullName: 'Asha Rao', email: 'asha@example.com', password: 'goodpass1' });
  });
});
