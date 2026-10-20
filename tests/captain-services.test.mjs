import assert from 'node:assert/strict';
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { captainOffersService, offeredServiceOptions } = await server.ssrLoadModule('/src/utils/captainServices.ts');
  const categories = [
    {id:'spa',title:'Beauty & Personal Care'},
    {id:'mehendi-service',title:'Mehendi Services'},
    {id:'saree-draping',title:'Saree Draping / Pre-pleating'},
  ];
  const mehendi = {categories:['spa'],subcategories:['spa-mehendi']};
  assert.equal(captainOffersService(mehendi,'spa-mehendi',categories),true);
  assert.equal(captainOffersService(mehendi,'spa-saree-draping',categories),false);
  assert.equal(captainOffersService({categories:['spa']},'spa-mehendi',categories),false);
  assert.equal(captainOffersService({categories:['mehendi-service']},'spa-mehendi',categories),true);
  assert.equal(captainOffersService({categories:['mehendi-service']},'spa-saree-draping',categories),false);
  assert.equal(offeredServiceOptions(mehendi,categories).length,10);
  console.log('Passed: explicit service matching, no sibling leakage, legacy specialists, and parent options.');
} finally { await server.close(); }
