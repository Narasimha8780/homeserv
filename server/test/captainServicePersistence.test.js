import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import { captainsRouter } from '../src/routes/captains.js';
import { Category } from '../src/models/Category.js';
import { Captain } from '../src/models/Captain.js';
import { issueVerificationToken } from '../src/utils/verificationToken.js';

test('registration, reload and editing retain multiple sub-services', { skip: !process.env.MONGODB_TEST_URI }, async () => {
  await mongoose.connect(process.env.MONGODB_TEST_URI, { dbName: 'homeserv_services_test_' + process.pid + '_' + Date.now() });
  const app = express();
  app.use(express.json());
  app.use('/captains', captainsRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.on('listening', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/captains';
  let sessionToken;
  const request = (path, method, body) => fetch(url + path, { method, headers: {'Content-Type':'application/json', ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})}, body: JSON.stringify(body) });
  try {
    await Category.create({_id:'spa',title:'Beauty & Personal Care',iconName:'Flower2'});
    const token = await issueVerificationToken('9000000001');
    const response = await request('', 'POST', {
      name:'Test Professional',cityId:'test-city',areas:['Test Area'],categories:['spa'],
      subcategories:['spa-mehendi','spa-saree-draping'], pin:'8937', verificationToken:token,
      whatsapp:'919000000001',avatar:'test.png',
    });
    assert.equal(response.status,201);
    const registration = await response.json();
    const created = registration.captain;
    sessionToken = registration.sessionToken;
    assert.deepEqual(created.subcategories,['spa-mehendi','spa-saree-draping']);
    const reloaded = await (await fetch(url)).json();
    assert.deepEqual(reloaded[0].subcategories,created.subcategories);
    const edited = await request('/' + created.id, 'PATCH', {subcategories:['spa-mehendi']});
    assert.equal(edited.status,200);
    assert.deepEqual((await Captain.findById(created.id)).subcategories.toObject(),['spa-mehendi']);
    const invalid = await request('/' + created.id,'PATCH',{subcategories:['electrician-wiring']});
    assert.equal(invalid.status,400);
    assert.deepEqual((await Captain.findById(created.id)).subcategories.toObject(),['spa-mehendi']);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
