import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '../App';
import { http } from '../utils/Models';
import { adminHttp } from './api';

const summary = {
  products: { total: 1, soldOut: 0, lowStock: 0 },
  orders: { total: 1, awaiting: 1, revenue: 336 },
  messages: { unread: 2 },
  recentOrders: [],
  recentMessages: [],
};

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.spyOn(http, 'get').mockResolvedValue({ data: [] });
  vi.spyOn(adminHttp, 'get').mockImplementation((url) =>
    Promise.resolve({ data: url === '/summary' ? summary : [] })
  );
  window.history.pushState({}, '', '/admin');
});

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.history.pushState({}, '', '/');
});

test('the admin panel asks for the password, then shows the overview without the shop header', async () => {
  const login = vi
    .spyOn(adminHttp, 'post')
    .mockResolvedValue({ data: { token: 'test-token', expiresAt: Date.now() + 60_000 } });
  render(<App />);

  fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'secret' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  expect(login).toHaveBeenCalledWith('/login', { password: 'secret' });
  expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();

  const nav = screen.getByRole('navigation', { name: 'Admin' });
  expect(await within(nav).findByRole('link', { name: 'Orders 1 new' })).toBeInTheDocument();
  expect(within(nav).getByRole('link', { name: 'Messages 2 unread' })).toBeInTheDocument();
});

test('a rejected session sends the admin back to sign in', async () => {
  window.sessionStorage.setItem(
    'depot_admin_session',
    JSON.stringify({ token: 'expired', expiresAt: Date.now() + 60_000 })
  );
  // Fail at the adapter, so the client's interceptors see the 401.
  adminHttp.get.mockRestore();
  const adapter = adminHttp.defaults.adapter;
  adminHttp.defaults.adapter = (config) =>
    Promise.reject(Object.assign(new Error('Unauthorized'), { config, response: { status: 401, data: {} } }));
  try {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Depot back room' })).toBeInTheDocument();
    expect(window.sessionStorage.getItem('depot_admin_session')).toBeNull();
  } finally {
    adminHttp.defaults.adapter = adapter;
  }
});
