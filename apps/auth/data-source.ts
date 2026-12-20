import { createDataSource } from '../../shared/data-source';
import { authEnvSchema } from '../../shared/env';

export default createDataSource({
  service: 'auth',
  envFilePath: ['apps/auth/.env', '.env'],
  validationSchema: authEnvSchema,
});
