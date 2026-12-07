declare module 'better-sqlite3-session-store';

import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId: number;
  }
}