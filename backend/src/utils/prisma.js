const { PrismaClient } = require('@prisma/client');

// One client per process. Reusing it across hot reloads / serverless
// invocations avoids exhausting the database connection limit.
const globalForPrisma = globalThis;
const prisma = globalForPrisma.__campusBitesPrisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__campusBitesPrisma = prisma;
}

module.exports = prisma;
