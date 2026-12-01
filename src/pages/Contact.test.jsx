import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '../App';
import { http } from '../utils/Models';

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.spyOn(http, 'get').mockImplementation((url) =>
    Promise.resolve({ data: url === '/posts' ? { data: [], total: 0 } : url.startsWith('/pages') ? {} : [] }),
  );
  window.history.pushState({}, '', '/contact');
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

const field = (label) => screen.getByLabelText(label, { exact: false });

test('fields are checked on leaving them, not while typing, and errors clear once fixed', async () => {
  render(<App />);
  const phone = await screen.findByRole('textbox', { name: /Phone/ });

  fireEvent.change(phone, { target: { value: '12' } });
  expect(screen.queryByText(/7 to 15 digits/)).not.toBeInTheDocument();
  fireEvent.blur(phone);
  expect(await screen.findByText(/7 to 15 digits/)).toBeInTheDocument();
  expect(phone).toHaveAttribute('aria-invalid', 'true');

  fireEvent.change(phone, { target: { value: '+994 50 123 45 67' } });
  expect(screen.queryByText(/7 to 15 digits/)).not.toBeInTheDocument();
  expect(phone).not.toHaveAttribute('aria-invalid');
});

test('submitting lists every problem, focuses the first, and sends nothing', async () => {
  const post = vi.spyOn(http, 'post');
  render(<App />);
  fireEvent.change(await screen.findByRole('textbox', { name: /Name/ }), { target: { value: 'Ann' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  const summary = await screen.findByRole('alert');
  expect(within(summary).getByText(/3 fields need a fix/)).toBeInTheDocument();
  expect(field('Email')).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
});

test('a valid message is sent trimmed', async () => {
  const post = vi.spyOn(http, 'post').mockResolvedValue({ data: { id: 1 } });
  render(<App />);
  const type = (name, value) => fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
  await screen.findByRole('textbox', { name: /Name/ });
  type(/Name/, '  Ann  ');
  type(/Email/, 'ann@example.test');
  type(/Phone/, '+994 50 123 45 67');
  type(/Message/, 'Is the oak bench still available?');
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await waitFor(() =>
    expect(post).toHaveBeenCalledWith('/contact', {
      name: 'Ann',
      email: 'ann@example.test',
      phone: '+994 50 123 45 67',
      message: 'Is the oak bench still available?',
    }),
  );
  expect(await screen.findByText(/Message sent/)).toBeInTheDocument();
});
