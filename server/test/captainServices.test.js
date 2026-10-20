import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCaptainSubcategories } from '../src/utils/captainServices.js';
import { Captain } from '../src/models/Captain.js';

test('multiple sub-services are accepted and deduplicated under their parent', () => {
  assert.deepEqual(validateCaptainSubcategories(['spa-mehendi', 'spa-saree-draping', 'spa-mehendi'], ['spa']), ['spa-mehendi', 'spa-saree-draping']);
});
test('rejects unknown, malformed and unrelated selections', () => {
  for (const value of ['spa-mehendi', [null], ['unknown'], ['electrician-wiring']]) {
    assert.throws(() => validateCaptainSubcategories(value, ['spa']));
  }
});
test('old listings and aliases remain supported', () => {
  assert.deepEqual(validateCaptainSubcategories(undefined, ['spa']), []);
  assert.deepEqual(validateCaptainSubcategories(['spa-mehendi'], ['women_spa']), ['spa-mehendi']);
  assert.deepEqual(validateCaptainSubcategories(['spa-mehendi'], ['custom'], [{_id:'custom',title:'Beauty & Personal Care'}]), ['spa-mehendi']);
});
test('captain model retains selected services in API output', () => {
  const captain = new Captain({ _id:'test', subcategories:['spa-mehendi','spa-saree-draping'] });
  assert.deepEqual(captain.toJSON().subcategories, ['spa-mehendi','spa-saree-draping']);
});
