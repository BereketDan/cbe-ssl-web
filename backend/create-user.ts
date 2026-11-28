import { createBetterAuth, migrateBetterAuth } from './better-auth';
import { emailAddress, openDatabase, validPassword } from './store';

async function main() {
  const email = emailAddress(process.argv[2]);
  const password = process.env.AUTH_NEW_USER_PASSWORD;
  if (!email || !validPassword(password)) {
    throw new Error('Provide an email argument and set AUTH_NEW_USER_PASSWORD (12-128 characters).');
  }
  const db = openDatabase();
  try {
    const auth = createBetterAuth(db);
    await migrateBetterAuth(db, auth);
    if (db.prepare('SELECT id FROM "user" WHERE email = ?').get(email)) {
      throw new Error('An account with this email already exists.');
    }
    await auth.api.signUpEmail({ body: { email, password, name: email } });
    console.log('Created account for ' + email);
  } finally {
    db.close();
  }
}

void main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
