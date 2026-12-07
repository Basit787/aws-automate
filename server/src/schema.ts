import Joi from 'joi';

export const configSchema = Joi.object({
  PORT: Joi.number().default(3001),
  HOST: Joi.string().default('127.0.0.1'),
  DATA_DIR: Joi.string().default('./data'),
  // markdown served on the client's /docs page; the repo root when run from server/
  DOCS_DIR: Joi.string().default('../docs'),
  README_PATH: Joi.string().default('../README.md'),
  ANTHROPIC_API_KEY: Joi.string().allow('').default(''),
  EMULATOR_REGISTRY: Joi.string().default('127.0.0.1:5100'),
  DATABASE_URL: Joi.string().allow('').default(''),
  BETTER_AUTH_SECRET: Joi.string().min(32).required(),
  BETTER_AUTH_URL: Joi.string().default('http://localhost:3000'),
});
