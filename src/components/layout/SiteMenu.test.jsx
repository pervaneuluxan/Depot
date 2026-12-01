import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '../../App';
import { http } from '../../utils/Models';

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.spyOn(http, 'get').mockImplementation((url) =>
    Promise.resolve({
      data:
        url === '/categories'
          ? [{ id: 1, slug: 'tables', title: 'Tables' }]
          : url === '/posts'
            ? { data: [], total: 0 }
            : [],
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

test('the menu opens full screen, hides the page behind it, and closes with Escape', async () => {
  render(<App />);
  const toggle = screen.getByRole('button', { name: 'Menu' });
  fireEvent.click(toggle);

  const dialog = await screen.findByRole('dialog', { name: 'Menu' });
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(within(dialog).getByRole('link', { name: 'Shop' })).toHaveFocus();
  expect(await within(dialog).findByRole('link', { name: 'Tables' })).toHaveAttribute('href', '/shop?category=tables');
  expect(document.querySelector('#main')).toHaveAttribute('inert');

  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(document.querySelector('#main')).not.toHaveAttribute('inert');
  expect(toggle).toHaveFocus();
});
