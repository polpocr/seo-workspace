import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decryptSecret, encryptSecret, parseEncryptionKey, toPublicSite } from './secrets';

test('AES-GCM roundtrip', () => {
  const key = parseEncryptionKey(Buffer.alloc(32, 7).toString('base64'));
  const blob = encryptSecret('sk-test-secret', key);
  assert.notEqual(blob, 'sk-test-secret');
  assert.equal(decryptSecret(blob, key), 'sk-test-secret');
});

test('ciphertext distinto en cada encrypt', () => {
  const key = parseEncryptionKey(Buffer.alloc(32, 7).toString('base64'));
  assert.notEqual(encryptSecret('sk-test-secret', key), encryptSecret('sk-test-secret', key));
});

test('toPublicSite nunca expone ciphertext', () => {
  const pub = toPublicSite({
    id: 's1',
    name: 'Acme',
    aiApiKeyCiphertext: 'ivtagcipher',
  });
  assert.equal(pub.aiKeyConfigured, true);
  assert.equal('aiApiKeyCiphertext' in pub, false);
  assert.equal(JSON.stringify(pub).includes('ivtagcipher'), false);
});
