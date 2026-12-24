import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { test } from 'node:test';

test('a port conflict exits even when Redis accepts TCP but never replies', async (t) => {
  const redis = createServer(socket => socket.resume());
  redis.listen(6379, '127.0.0.1');
  await once(redis, 'listening');
  t.after(() => { redis.close(); });
  const blocker = createServer();
  blocker.listen(0, '0.0.0.0');
  await once(blocker, 'listening');
  t.after(() => { blocker.close(); });
  const address = blocker.address();
  assert.ok(address && typeof address !== 'string');
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { ...process.env, PORT: String(address.port), REDIS_HOST: '127.0.0.1' },
    timeout: 5000,
    killSignal: 'SIGKILL',
  });
  const [code, signal] = await once(child, 'exit');
  assert.equal(signal, null, 'startup hung during Redis cleanup');
  assert.equal(code, 1);
});
