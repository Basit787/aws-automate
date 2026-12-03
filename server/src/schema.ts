import Joi from 'joi';

export const configSchema = Joi.object({
  PORT: Joi.number().default(3001),
  HOST: Joi.string().default('127.0.0.1'),
  DATA_DIR: Joi.string().default('./data'),
  LLM_PROVIDER: Joi.string().valid('anthropic', 'ollama').default('anthropic'),
  ANTHROPIC_API_KEY: Joi.string().allow('').default(''),
  OLLAMA_URL: Joi.string().default('http://127.0.0.1:11434'),
  OLLAMA_MODEL: Joi.string().default('qwen2.5:3b'),
  OLLAMA_NUM_CTX: Joi.number().default(16384),
  EMULATOR_REGISTRY: Joi.string().default('127.0.0.1:5100'),
  DATABASE_URL: Joi.string().allow('').default(''),
  BETTER_AUTH_SECRET: Joi.string().allow('').default(''),
  BETTER_AUTH_URL: Joi.string().default('http://localhost:3000'),
});
