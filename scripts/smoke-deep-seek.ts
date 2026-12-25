import { env } from '../src/config/env.js';
import { smokeCheck } from '../src/services/deep-seek/actions.js';
import { createDeepSeekClient } from '../src/services/deep-seek/connection.js';

const client = createDeepSeekClient({
  key: env.deepSeekApiKey ?? '',
  model: env.deepSeekModel,
});

const result = await smokeCheck(client);

console.log(result);