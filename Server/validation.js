
const Joi = require('joi');
const Ajv = require('ajv');

const joiSchema = Joi.object({
  name: Joi.string().min(2).required(),
  nachname: Joi.string().min(2).required(),
  alter: Joi.number().integer().min(0).max(120).required(),
  beschreibung: Joi.string().allow('').optional()
}).unknown(false);

const ajv = new Ajv({ allErrors: true });

const jsonSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', minLength: 2 },
    nachname: { type: 'string', minLength: 2 },
    alter: { type: 'integer', minimum: 0, maximum: 120 },
    beschreibung: { type: 'string' }
  },
  required: ['name', 'nachname', 'alter'],
  additionalProperties: false
};

const validateAjv = ajv.compile(jsonSchema);

function validateMetadata(metadata) {
  let data;

  try {
    data = JSON.parse(metadata);
  } catch {
    return { valid: false, errors: ['Ungültiges JSON'] };
  }

  const joiResult = joiSchema.validate(data, {
    abortEarly: false,
    convert: false
  });

  const ajvValid = validateAjv(data);

  const errors = [];

  if (joiResult.error) {
    errors.push(...joiResult.error.details.map(e => e.message));
  }

  if (!ajvValid) {
    errors.push(...validateAjv.errors.map(e => e.message));
  }

  return {
    valid: errors.length === 0,
    data,
    errors
  };
}

module.exports = { validateMetadata };
