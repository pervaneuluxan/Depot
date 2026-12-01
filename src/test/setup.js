import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { clearApiCache } from '../utils/Models';

// Each test mocks its own API responses, so nothing may carry over.
afterEach(() => clearApiCache());
