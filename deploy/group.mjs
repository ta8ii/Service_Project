// Runs several services in one container, so the 14 parts fit in 3 Railway services.
// Every service is still its own Node process, with its own port and its own database.
//
//   node deploy/group.mjs build    install and build the services of SERVICE_GROUP
//   node deploy/group.mjs start    run them
//
// Variables: SERVICE_GROUP (core | shop | social), MONGODB_BASE_URI (the Atlas connection
// string without a database name), JWT_SECRET. The *_URL variables are filled in here.
import { execSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";

// name: [group, folder, port, database]
const SERVICES = {
  gateway: ["core", "gateway", 4000, null],
  auth: ["core", "auth-service", 4001, "campus_auth"],
  course: ["core", "services/course-service", 5001, "campus_courses"],
  enrollment: ["core", "services/enrollment-service", 5002, "campus_enrollments"],
  menu: ["core", "services/menu-service", 5003, "campus_menu"],
  order: ["shop", "services/order-service", 5004, "campus_orders"],
  book: ["shop", "services/book-service", 5005, "campus_books"],
  borrowing: ["shop", "services/borrowing-service", 5006, "campus_borrowings"],
  event: ["shop", "services/event-service", 5007, "campus_events"],
  ticket: ["shop", "services/ticket-service", 5008, "campus_tickets"],
  group: ["social", "services/group-service", 5009, "campus_groups"],
  message: ["social", "services/message-service", 5010, "campus_messages"],
  route: ["social", "services/route-service", 5011, "campus_routes"],
  trip: ["social", "services/trip-service", 5012, "campus_trips"],
};

const env = process.env;
const action = process.argv[2];
const group = env.SERVICE_GROUP;
const mine = Object.entries(SERVICES).filter(([, [g]]) => g === group);
if (!mine.length) throw new Error("SERVICE_GROUP must be core, shop or social");

if (action === "build") {
  for (const [name, [, folder]] of mine) {
    console.log(`--- building ${name}`);
    execSync("npm ci --include=dev && npm run build && npm prune --omit=dev", { cwd: folder, stdio: "inherit" });
  }
  process.exit(0);
}

for (const key of ["MONGODB_BASE_URI", "JWT_SECRET"]) {
  if (!env[key]) throw new Error(`Missing environment variable: ${key}`);
}

// PORT_OFFSET is only for testing on a computer where the normal ports are busy
const offset = Number(env.PORT_OFFSET ?? 0);

// Same group: localhost. Another group: Railway's private network (<service name>.railway.internal).
const urlOf = (name) => {
  const [g, , port] = SERVICES[name];
  const host = g === group ? "localhost" : (env[`HOST_${g.toUpperCase()}`] ?? `${g}.railway.internal`);
  return `http://${host}:${port + offset}`;
};
const urls = Object.fromEntries(
  Object.keys(SERVICES)
    .filter((name) => name !== "gateway")
    .map((name) => [`${name.toUpperCase()}_SERVICE_URL`, urlOf(name)]),
);

const databaseUri = (db) => env.MONGODB_BASE_URI.replace(/^(mongodb(?:\+srv)?:\/\/[^/?]+)\/?[^?]*/, `$1/${db}`);
const webhookSecret = env.WEBHOOK_SECRET ?? randomBytes(32).toString("hex");

const children = mine.map(([name, [, folder, port, db]]) => {
  const child = spawn(process.execPath, ["--max-old-space-size=128", "dist/main"], {
    cwd: folder,
    stdio: "inherit",
    env: {
      ...env,
      ...urls,
      PORT: String(port + offset),
      ...(db ? { MONGODB_URI: databaseUri(db) } : {}),
      ...(name === "order" ? { PUBLIC_URL: urlOf("order"), WEBHOOK_SECRET: webhookSecret } : {}),
    },
  });
  // If one service stops, stop the whole container so Railway restarts it
  child.on("exit", (code) => {
    console.error(`${name} stopped with code ${code}`);
    for (const other of children) other.kill();
    process.exit(code || 1);
  });
  return child;
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    for (const child of children) child.kill();
    process.exit(0);
  });
}
