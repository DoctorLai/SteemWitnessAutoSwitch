// Local stand-ins for the services the monitor talks to. The tests run the real steem, nodemailer
// and AWS libraries against them, without reaching the network.
import { createServer as createHttpServer } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { createInterface } from 'node:readline';

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server.address().port;
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

/**
 * A Steem RPC node with one witness. A broadcast changes the signing key, as on the real chain.
 * Methods in `failing` answer with an error, and methods in `hanging` never answer.
 */
export async function startSteemNode({ witness, activeKeys = [] }) {
  const node = {
    witness: {
      url: 'https://witness.example.com',
      total_missed: 100,
      props: {
        account_creation_fee: '3.000 STEEM',
        maximum_block_size: 65536,
        sbd_interest_rate: 0,
        account_subsidy_budget: 797,
      },
      ...witness,
    },
    activeKeys,
    broadcasts: [],
    failing: new Set(),
    hanging: new Set(),
  };
  const methods = {
    get_witness_by_account: () => node.witness,
    get_accounts: () =>
      node.activeKeys ? [{ active: { key_auths: node.activeKeys.map((key) => [key, 1]) } }] : [],
    get_dynamic_global_properties: () => ({
      time: new Date().toISOString().slice(0, 19),
      last_irreversible_block_num: 1000,
    }),
    get_block_header: () => ({ previous: '000003e7'.padEnd(40, 'a') }),
    broadcast_transaction_synchronous: ([transaction]) => {
      node.broadcasts.push(transaction);
      node.witness.signing_key = transaction.operations[0][1].block_signing_key;
      return { id: 'transaction-id' };
    },
  };
  const server = createHttpServer(async (request, response) => {
    const { id, params } = JSON.parse(await readBody(request));
    const [, method, args] = params;
    if (node.hanging.has(method)) {
      return;
    }
    const reply = node.failing.has(method)
      ? { error: { code: -32000, message: `${method} failed` } }
      : { result: methods[method](args) ?? null };
    response.end(JSON.stringify({ jsonrpc: '2.0', id, ...reply }));
  });
  node.url = `http://127.0.0.1:${await listen(server)}`;
  node.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return node;
}

/** An SMTP server that keeps the messages it receives. */
export async function startMailServer() {
  const messages = [];
  const server = createTcpServer((socket) => {
    const reply = (text) => socket.write(`${text}\r\n`);
    let message = null;
    reply('220 ready');
    createInterface({ input: socket }).on('line', (line) => {
      if (message && line === '.') {
        // A trailing "=" continues a long line (quoted-printable).
        messages.push(message.join('\n').replaceAll('=\n', ''));
        message = null;
        reply('250 accepted');
      } else if (message) {
        message.push(line);
      } else if (line.startsWith('EHLO')) {
        reply('250-localhost\r\n250 AUTH PLAIN');
      } else if (line.startsWith('AUTH')) {
        reply('235 authenticated');
      } else if (line === 'DATA') {
        message = [];
        reply('354 go ahead');
      } else if (line === 'QUIT') {
        socket.end('221 bye\r\n');
      } else {
        reply('250 ok');
      }
    });
  });
  const port = await listen(server);
  return { port, messages, close: () => server.close() };
}

/** An AWS SNS endpoint that keeps the messages it receives. */
export async function startSnsServer() {
  const sns = { requests: [], failing: false };
  const server = createHttpServer(async (request, response) => {
    const form = new URLSearchParams(await readBody(request));
    response.setHeader('content-type', 'text/xml');
    if (sns.failing) {
      response.statusCode = 403;
      response.end(
        '<ErrorResponse><Error><Code>AuthorizationError</Code><Message>Not allowed</Message></Error></ErrorResponse>',
      );
      return;
    }
    sns.requests.push({ phone: form.get('PhoneNumber'), message: form.get('Message') });
    response.end(
      '<PublishResponse><PublishResult><MessageId>1</MessageId></PublishResult></PublishResponse>',
    );
  });
  sns.url = `http://127.0.0.1:${await listen(server)}`;
  sns.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return sns;
}
