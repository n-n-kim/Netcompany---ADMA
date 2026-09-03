import Joi from "joi";

export const environmentValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "test", "production")
    .default("development"),
  PORT: Joi.number().port().default(3001),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ["postgres", "postgresql"] })
    .default(
      "postgresql://adma:adma_dev_password@localhost:5432/adma",
    ),
  DATABASE_SSL: Joi.boolean().truthy("true").falsy("false").default(false),
  DATABASE_LOGGING: Joi.boolean().truthy("true").falsy("false").default(false),
  CORS_ORIGINS: Joi.string()
    .allow("")
    .default("http://localhost:5173,http://localhost:8443"),
});
