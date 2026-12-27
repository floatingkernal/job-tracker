import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeLink } from '../client/src/links.js';

test('allows https links', () => {
  assert.equal(safeLink('https://mail.google.com/mail/u/0/#inbox/abc'), 'https://mail.google.com/mail/u/0/#inbox/abc');
});

test('rejects anything else', () => {
  for (const url of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,hi', 'http://example.com', '/relative', '', undefined]) {
    assert.equal(safeLink(url), null, String(url));
  }
});
