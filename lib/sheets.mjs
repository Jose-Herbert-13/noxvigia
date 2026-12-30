const HEADER = ['evento_json', 'tipo', 'data_hora', 'responsavel', 'id_registro'];


/** Append-only event storage. Existing sheets are never overwritten. */
export function createSheetsClient({
  sheetId,
  getToken,
  fetcher = fetch, tab = 'Eventos', allowedTypes = ['create', 'revoke', 'ban', 'member-ban', 'member-edit', 'record-edit', 'lift-ban']
}) {
  const TAB = tab;
  const base = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(sheetId);
  let readyAt = 0;
  let preparing;
  async function request(path, {
    method = 'GET',
    body
  } = {}) {
    const response = await fetcher(base + path, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: 'Bearer ' + (await getToken()),
        'Content-Type': 'application/json'
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (!response.ok) {
      const err = new Error('Não foi possível acessar o Google Planilhas. Confira o ID e as permissões.');
      err.status = response.status;
      throw err;
    }
    return response.json();
  }
  const range = r => '/values/' + encodeURIComponent(TAB + '!' + r);
  async function hasTab() {
    const result = await request('?fields=sheets.properties.title');
    return (result.sheets || []).some(s => s.properties.title === TAB);
  }
  async function prepare() {
    if (!(await hasTab())) {
      try {
        await request(':batchUpdate', {
          method: 'POST',
          body: {
            requests: [{
              addSheet: {
                properties: {
                  title: TAB
                }
              }
            }]
          }
        });
      } catch (error) {
        // Another instance may have created this tab concurrently.
        if (!(await hasTab())) throw error;
      }
    }
    const result = await request(range('A1:E1'));
    const first = result.values?.[0] || [];
    if (first.length === 0) {
      // Do not claim an existing tab that contains unrelated rows.
      const existing = await request(range('A2:E'));
      if (existing.values?.some(r => r.some(v => v !== ''))) throw new Error('A aba de registros contém dados sem cabeçalho. Escolha uma planilha vazia.');
      await request(range('A1:E1') + '?valueInputOption=RAW', {
        method: 'PUT',
        body: {
          values: [HEADER]
        }
      });
    } else if (first[0] !== HEADER[0]) {
      throw new Error('A aba de registros já possui outro formato. Escolha uma planilha vazia.');
    }
    readyAt = Date.now();
  }
  async function ensure() {
    if (Date.now() - readyAt < 300000) return;
    if (!preparing) preparing = prepare().finally(() => {
      preparing = undefined;
    });
    return preparing;
  }
  return {
    ensure,
    async readEvents() {
      await ensure();
      const data = await request(range('A2:A'));
      return (data.values || []).filter(row => row[0]).map(row => {
        const event = JSON.parse(row[0]);
        if (!event || !allowedTypes.includes(event.type)) throw new Error('Evento inválido na planilha.');
        return event;
      });
    },
    async appendEvent(event) {
      await ensure();
      const record = event.record;
      await request(range('A:E') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', {
        method: 'POST',
        body: {
          values: [[JSON.stringify(event), event.type, record?.createdAt || event.at || '', record?.actor || event.actor || '', record?.id || event.id || '']]
        }
      });
    }
  };
}
