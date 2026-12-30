import test from 'node:test';
import assert from 'node:assert/strict';
import { createSheetsClient } from './sheets.mjs';
function mockSheet({
  existing = false,
  header = [],
  rows = []
} = {}) {
  let tab = existing,
    first = [...header],
    stored = [...rows];
  const calls = [];
  const fetcher = async (url, options) => {
    const method = options.method,
      path = decodeURIComponent(new URL(url).pathname),
      body = options.body && JSON.parse(options.body);
    calls.push({
      path,
      method,
      body
    });
    const response = (data, status = 200) => new Response(JSON.stringify(data), {
      status
    });
    if (path.endsWith(':batchUpdate')) {
      tab = true;
      return response({});
    }
    if (!path.includes('/values/')) return response({
      sheets: tab ? [{
        properties: {
          title: 'Eventos'
        }
      }] : []
    });
    if (path.endsWith('A1:E1') && method === 'PUT') {
      first = body.values[0];
      return response({});
    }
    if (path.endsWith('A1:E1')) return response({
      values: first.length ? [first] : []
    });
    if (path.endsWith('A2:E')) return response({
      values: stored
    });
    if (path.endsWith('A2:A')) return response({
      values: stored.map(r => [r[0]])
    });
    if (path.endsWith(':append')) {
      stored.push(body.values[0]);
      return response({});
    }
    return response({}, 404);
  };
  return {
    client: createSheetsClient({
      sheetId: 'test',
      getToken: async () => 'token',
      fetcher
    }),
    calls
  };
}
test('initializes empty sheet and appends an event using RAW', async () => {
  const {
    client,
    calls
  } = mockSheet();
  assert.deepEqual(await client.readEvents(), []);
  const event = {
    type: 'create',
    record: {
      id: 'abc',
      actor: 'admin',
      createdAt: 'today'
    }
  };
  await client.appendEvent(event);
  assert.deepEqual(await client.readEvents(), [event]);
  assert.equal(calls.filter(c => c.path.endsWith(':batchUpdate')).length, 1);
  assert.equal(calls.find(c => c.method === 'PUT').body.values[0][0], 'evento_json');
});
test('refuses to overwrite an unrelated existing tab', async () => {
  const {
    client,
    calls
  } = mockSheet({
    existing: true,
    header: ['Other data']
  });
  await assert.rejects(client.ensure(), /outro formato/);
  assert.equal(calls.some(c => c.method === 'PUT'), false);
});
test('refuses to overwrite data in a tab missing its header', async () => {
  const {
    client,
    calls
  } = mockSheet({
    existing: true,
    rows: [['existing data']]
  });
  await assert.rejects(client.ensure(), /sem cabeçalho/);
  assert.equal(calls.some(c => c.method === 'PUT'), false);
});
