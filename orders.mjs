import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { databasePath } from './server.mjs';

if (!existsSync(databasePath)) {
  console.log('No recommendations yet.');
} else {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  const tickets = database.prepare(`SELECT number, created, restaurant, location, dish, note, name
    FROM recommendations ORDER BY number DESC`);
  for (const ticket of tickets.iterate()) console.log(ticket);
  database.close();
}
