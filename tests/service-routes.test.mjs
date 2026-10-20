import assert from 'node:assert/strict';
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const {servicePath,readServicePath} = await server.ssrLoadModule('/src/utils/serviceRoutes.ts');
  const categories=[{id:'electrician',title:'Electrician'},{id:'spa',title:'Beauty & Personal Care'}];
  assert.equal(servicePath('electrician','electrician-wiring',categories),'/electrician/wiring-rewiring');
  assert.deepEqual(readServicePath('/Electrician/',categories),{categoryId:'electrician',subcategoryId:null});
  assert.deepEqual(readServicePath('/spa/saree-draping-pre-pleating',categories),{categoryId:'spa',subcategoryId:'spa-saree-draping'});
  assert.equal(readServicePath('/spa/not-a-service',categories),null);
  assert.equal(readServicePath('/unknown',categories),null);
  assert.equal(readServicePath('/spa/mehendi-services/extra',categories),null);
  assert.equal(servicePath('spa','spa-mehendi',categories),'/beauty-personal-care/mehendi-services');
  assert.equal(servicePath(null,null,categories),'/');
  console.log('Passed: stable URL generation, case/trailing slash handling, nested routes and invalid routes.');
} finally {await server.close();}
