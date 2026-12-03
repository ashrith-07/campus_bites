// Validates req[source] against a Zod schema. On success the parsed value
// (with defaults, trimming and coercion applied) replaces the raw input.
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  if (source === 'query') {
    // req.query is a getter in Express 5; stash parsed values separately.
    req.validatedQuery = result.data;
  } else {
    req[source] = result.data;
  }
  next();
};

module.exports = { validate };
