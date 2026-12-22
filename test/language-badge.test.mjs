import { expect, test } from 'vitest';
import { createBadge } from '../scripts/language-badge.js';

test.each([
  [{ JavaScript: 5886, Dockerfile: 121, Shell: 94 }, '96.5%'],
  [{ Python: 10 }, '0.0%'],
  [{}, '0.0%'],
])('%j is %s JavaScript', (languages, message) => {
  expect(createBadge(languages)).toMatchObject({ schemaVersion: 1, label: 'JavaScript', message });
});
