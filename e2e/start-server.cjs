// Starts the Express API for the browser tests.
// NODE_ENV=test, as in the server's own tests, so the rate limits don't trip
// when every test registers a fresh user. MongoDB comes from E2E_MONGODB_URI,
// or an in-memory server when it isn't set.
const path = require('path');

const serverDir = path.join(__dirname, '../server');
const fromServer = name => require(require.resolve(name, { paths: [serverDir] }));

async function main() {
  let uri = process.env.E2E_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = fromServer('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    uri = mongod.getUri('musictube-e2e');
  }
  process.env.MONGODB_URI = uri;
  process.env.NODE_ENV = 'test';

  fromServer('ts-node').register({ project: path.join(serverDir, 'tsconfig.json'), transpileOnly: true });
  require(path.join(serverDir, 'src/index.ts'));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
