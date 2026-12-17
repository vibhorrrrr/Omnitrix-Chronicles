import { migrateTestDatabase } from "./db";

export default function setup(): void {
  migrateTestDatabase();
}
