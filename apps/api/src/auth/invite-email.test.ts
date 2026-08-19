import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inviteEmail } from './invite-email';

test('inviteEmail incluye org, rol y URL', () => {
  const url = 'http://localhost:5173/invite/abc123';
  const mail = inviteEmail({ orgName: 'Acme', role: 'editor', url });
  assert.match(mail.subject, /Acme/);
  assert.match(mail.text, /editor/);
  assert.ok(mail.text.includes(url));
  assert.ok(mail.html.includes(url));
  assert.match(mail.html, /Acme/);
});
