import { createDataSource } from '../../shared/data-source.js';
import { authEnvSchema } from '../../shared/env.js';

export default await createDataSource({
  service: 'auth',
  envFilePath: ['apps/auth/.env', '.env'],
  validationSchema: authEnvSchema,
});
