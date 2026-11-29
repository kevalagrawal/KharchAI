// Optional demo account for evaluators. Set VITE_DEMO_EMAIL and
// VITE_DEMO_PASSWORD (client env) to pre-fill the login form and show a
// "Use demo account" button. These values are public once built.
export const DEMO = {
  email: import.meta.env.VITE_DEMO_EMAIL || '',
  password: import.meta.env.VITE_DEMO_PASSWORD || '',
};

export const hasDemo = Boolean(DEMO.email && DEMO.password);
