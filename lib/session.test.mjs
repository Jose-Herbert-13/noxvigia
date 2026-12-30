import test from 'node:test';
import assert from 'node:assert/strict';
import { configured, sign, verify, session, serviceAccount, spreadsheetId } from './server.mjs';

Object.assign(process.env, {
  APP_URL: 'http://localhost:3000',
  GOOGLE_CLIENT_ID: 'test-id',
  GOOGLE_CLIENT_SECRET: 'test-secret',
  REGISTRY_SHEET_ID: 'test-sheet',
  GOOGLE_SERVICE_ACCOUNT_EMAIL: 'test@example.invalid',
  GOOGLE_PRIVATE_KEY: 'test-value-not-a-key',
  SESSION_SECRET: 'a-test-only-secret-at-least-32-characters'
});

test('accepts only a valid, unexpired signed session with a verified identity', () => {
  const token = sign({kind:'session',sub:'user-1',email:'allowed@example.invalid',exp:Date.now()+60000});
  const req = value => ({cookies:{get:()=>({value})}});
  assert.equal(session(req(token)).email,'allowed@example.invalid');
  assert.equal(verify(token+'.extra'),null);
  assert.equal(verify(token+'='),null);
  assert.equal(verify(sign({kind:'session',exp:Date.now()-1})),null);
  assert.equal(session(req(sign({kind:'session',email:'missing-sub@example.invalid',exp:Date.now()+60000}))),null);
  const [payload,sig] = token.split('.');
  assert.equal(verify(payload + '.' + (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)),null);
});
test('rejects non-local insecure app URL and missing config', () => {
  assert.equal(configured(),true);
  process.env.APP_URL='http://example.invalid';
  assert.equal(configured(),false);
  process.env.APP_URL='http://localhost:3000';
  const secret=process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;
  assert.equal(configured(),false);
  process.env.SESSION_SECRET=secret;
});
test('accepts the service account JSON and a standard Google Sheet URL',()=>{
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON=JSON.stringify({client_email:'a@example.invalid',private_key:'test'});
  assert.deepEqual(serviceAccount(),{email:'a@example.invalid',privateKey:'test'});
  assert.equal(spreadsheetId('https://docs.google.com/spreadsheets/d/abc_123/edit#gid=0'),'abc_123');
  assert.throws(()=>spreadsheetId('https://example.invalid/spreadsheets/d/abc/edit'));
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON='bad json';
  assert.equal(configured(),false);
  delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
});
