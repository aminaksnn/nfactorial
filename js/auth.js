// Auth wrapper used by all pages
async function signUp(email, password, name) {
  return dbSignUp(email, password, name || email.split('@')[0]);
}

async function signIn(email, password) {
  return dbSignIn(email, password);
}

async function signOut() {
  await dbSignOut();
  window.location.href = 'index.html';
}

async function getCurrentUser() {
  return dbGetCurrentUser();
}
