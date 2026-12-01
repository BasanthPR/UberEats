# MongoDB setup

Express uses MongoDB for application data and session persistence. Mongoose models cover users, customer and restaurant profiles, dishes, and orders. Customer profiles embed cart items. Passwords are hashed with bcrypt before storage.

Start a local MongoDB instance, then create a `.env` file in `backend/` to override defaults. Keep credentials in local environment variables or in your deployment's secret store.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/uber_eats_db
PORT=3002
FRONTEND_URL=http://localhost:3000
KAFKA_BROKER=localhost:9092
```

Set `SESSION_SECRET` to a locally generated value, such as the output of `openssl rand -hex 32`. The same MongoDB URI is used by Mongoose and `connect-mongo`. To use MongoDB Atlas, supply a connection string through `MONGODB_URI`.

Run `npm run seed` only against a disposable development database. The seed script clears existing collections before creating sample records. See the [main README](../README.md#run-locally) for startup and verification commands.
