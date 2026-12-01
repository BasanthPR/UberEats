# UberEats | Event-Driven Food Ordering Backend

This DATA 236 Distributed Systems course project follows an order from a customer's cart to a restaurant's fulfillment queue. The Express API owns the transaction-facing workflow, MongoDB stores the order and session, and Kafka carries order and notification events to consumers. The checked-out source supports running the backend independently.

## From menu to fulfillment

1. **Account and catalog.** Customers and restaurants register or sign in with a session cookie. Restaurants maintain profiles, delivery fees, estimated delivery windows, and menu items. Customers browse restaurants and dishes, save favorites, and manage a single-restaurant cart.
2. **Checkout.** The order API reads unit prices from stored dish records, multiplies by quantity, and adds the restaurant's delivery fee. It saves an order with status `placed`, clears the cart, and publishes `order-created` and `restaurant-notification`. Card and cash are stored as order fields.
3. **Fulfillment.** A restaurant can list its own orders and update their status. The API persists the change and publishes `order-updated` and `customer-notification`. The customer can retrieve the order from their own session. The restaurant can archive completed orders.
4. **Event processing.** Three consumer groups run inside the Express process. The order consumer reads creation and update events and reconciles stored status. The restaurant consumer can move an untouched demo order from `placed` to `Preparing` after 15 seconds, then to `On the Way` after another 15 seconds. The customer notification consumer logs status updates.

## Architecture and stack

```mermaid
flowchart LR
    C[Customer and restaurant HTTP clients] --> A[Node.js and Express REST API]
    A --> M[(MongoDB application data and sessions)]
    A --> K[Apache Kafka topics]
    K --> G[Order, restaurant and notification consumers]
    G --> M
    G --> L[Local event logs]
```

| Layer | Implementation |
| --- | --- |
| HTTP and identity | Node.js, Express 4, CORS, body-parser, cookie-parser, express-session and connect-mongo. bcryptjs hashes passwords with a cost factor of 10. Session cookies are configured for one day. |
| Storage and uploads | MongoDB and Mongoose 8 for users, customer and restaurant profiles, dishes and orders. Carts are embedded in customer profiles in the active API. Multer handles profile and dish images on the local filesystem. |
| Messaging | Apache Kafka and KafkaJS 2.2.4. The app initializes 4 topics with 1 partition and replication factor 1 per topic when it creates them, and runs 3 consumer groups. |
| Delivery and testing | Dockerfile, Docker Compose and Kubernetes manifests, Apache JMeter load-plan template, Node.js demo scripts, and local Kafka logs. |

| API prefix | Responsibility |
| --- | --- |
| `/auth` | Health, registration, role-specific sign-in, current session, and logout |
| `/customer` | Profile, profile image, favorites, cart, and order history |
| `/restaurant` | Public discovery, restaurant profile, and profile image |
| `/dishes` | Dish creation and editing, restaurant menu reads |
| `/orders` | Checkout, customer and restaurant queues, order details, fulfillment and archiving |

[HTTP server](backend/server.js) · [Order routes](backend/routes/orderRoutes.js) · [Order model](backend/models/Order.js) · [Kafka configuration](backend/config/kafka.js) · [Consumer handlers](backend/services/kafkaConsumers.js)

MongoDB writes happen before Kafka publishes. The demo has no transactional outbox, and the logs record a send attempt before the broker acknowledges it. Consumer-side records show what was actually received. Notification handlers log events locally. Payments and estimated delivery windows are recorded fields, and the demo does not charge cards or dispatch couriers.

## What was verified

A local smoke run used Node.js 23.11.0, MongoDB 6.0.22 and a single Kafka 3.9.0 broker. It checked 17 HTTP responses, including the expected `401` for a guest accessing a protected route. It created separate customer and restaurant sessions, published a menu item, filled a cart, checked out, and retrieved the updated order from both roles.

- **Checkout.** Two items at $12.50 each plus a $3.99 delivery fee gave $28.99. The server used the stored dish price and cleared the cart after saving the order.
- **Order state and events.** A restaurant update moved the order from `placed` to `Delivered`. A subsequent customer read confirmed the persisted status after the local logs recorded consumer receipt on all 4 topics for that order. A second order left untouched was observed moving to `Preparing` and then `On the Way` through the Kafka demo consumer.

The [JMeter plan](jmeter/UberEats_TestPlan.jmx) configures the workloads below. These numbers describe the test plan. There are no committed latency percentiles, throughput, or error-rate results.

| JMeter group | Virtual users | Ramp-up | Loops per user |
| --- | ---: | ---: | ---: |
| Authentication | 50 | 10 s | 5 |
| Restaurant API | 100 | 20 s | 10 |
| Order processing | 30 | 15 s | 2 |

The plan needs a few updates before a repeatable run. Use `/restaurant` for discovery, capture the Express session cookie from a login response, use valid MongoDB fixture IDs, and extract `$.order_id` from checkout. The [archived Kafka excerpt](kafka-demo-export/kafka-messages-excerpt.md) illustrates event flow.

## Run locally

Start MongoDB and a Kafka broker. From the repository root, run the backend with local configuration.

```sh
cd backend
npm ci
export MONGODB_URI=mongodb://127.0.0.1:27017/uber_eats_db
export KAFKA_BROKER=localhost:9092
export SESSION_SECRET="$(openssl rand -hex 32)"
npm start
```

```sh
curl --fail --silent --show-error http://localhost:3002/auth/health
```

Wait for `Kafka setup complete` before testing order events. The health endpoint checks the HTTP process. Watch `backend/logs/kafka-messages.log` for event records or use [the demo scripts](backend/demo-kafka-with-logs.js) with an isolated database. For a clean walkthrough, register one customer and one restaurant, save their cookies separately, add a dish, add it to the cart, post an order, and check the resulting events and order status. `npm run seed` clears and populates the application collections. Run it only against a disposable development database. [MongoDB setup](backend/MONGODB-SETUP.md)

## Deployment files and checkout scope

The backend [Dockerfile](backend/Dockerfile) uses Node.js 18 Alpine and exposes port 3002. [Docker Compose](docker-compose.yml) describes MongoDB, Kafka and ZooKeeper, and the API and frontend services. The [Kubernetes backend manifest](kubernetes/backend.yaml) configures two API replicas, an HTTP readiness probe, and a 1 GiB shared upload claim. These are deployment settings from the repository. The local smoke run used standalone processes.

The `frontend/` entry points to an external Git commit and the repository has no `.gitmodules` mapping for it. A standard clone provides the backend, tests and deployment files. Building the Compose frontend service or frontend Kubernetes image requires the missing frontend checkout.
