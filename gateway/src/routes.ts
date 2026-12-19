// THE ROUTE TABLE: the only place that says which service owns which URL.
// To add a service: add one line here and its URL in .env.
//
// Rule: the gateway removes "/api" from the start of the path.
// Example: GET /api/courses/1  ->  GET {COURSE_SERVICE_URL}/courses/1

export type Route = {
  prefix: string; // what the frontend calls
  envName: string; // the .env variable that holds the service URL
};

export const ROUTES: Route[] = [
  { prefix: '/api/auth', envName: 'AUTH_SERVICE_URL' },
  { prefix: '/api/courses', envName: 'COURSE_SERVICE_URL' },
  { prefix: '/api/enrollments', envName: 'ENROLLMENT_SERVICE_URL' },
  { prefix: '/api/menu', envName: 'MENU_SERVICE_URL' },
  { prefix: '/api/orders', envName: 'ORDER_SERVICE_URL' },
  { prefix: '/api/webhooks', envName: 'ORDER_SERVICE_URL' },
  { prefix: '/api/fake-payment', envName: 'ORDER_SERVICE_URL' },
  { prefix: '/api/books', envName: 'BOOK_SERVICE_URL' },
  { prefix: '/api/borrowings', envName: 'BORROWING_SERVICE_URL' },
  { prefix: '/api/events', envName: 'EVENT_SERVICE_URL' },
  { prefix: '/api/tickets', envName: 'TICKET_SERVICE_URL' },
  { prefix: '/api/groups', envName: 'GROUP_SERVICE_URL' },
  { prefix: '/api/messages', envName: 'MESSAGE_SERVICE_URL' },
  { prefix: '/api/routes', envName: 'ROUTE_SERVICE_URL' },
  { prefix: '/api/trips', envName: 'TRIP_SERVICE_URL' },
];

// WebSockets are NOT under /api. The path is sent to the service unchanged.
export const SOCKET_ROUTES: Route[] = [
  { prefix: '/chat-socket', envName: 'MESSAGE_SERVICE_URL' },
  { prefix: '/tracking-socket', envName: 'TRIP_SERVICE_URL' },
];

// true for "/api/menu", "/api/menu/123" and "/api/menu?x=1", but NOT for "/api/menus"
export function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(prefix + '/') || path.startsWith(prefix + '?');
}
