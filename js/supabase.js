// Supabase client setup with localStorage fallback
// Replace SUPABASE_URL and SUPABASE_ANON_KEY with your project credentials
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

let supabase = null;

function initSupabase() {
  if (typeof window.supabase !== 'undefined' && SUPABASE_URL !== 'YOUR_SUPABASE_URL') {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return true;
  }
  return false;
}

// ── Local storage DB ──
const LOCAL_USERS_KEY  = 'bg_users';
const LOCAL_SESSION_KEY = 'bg_session';
const LOCAL_GAMES_KEY  = 'bg_games';

function localGetUsers() {
  try { return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]'); } catch { return []; }
}
function localSaveUsers(users) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}
function localGetSession() {
  try { return JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || 'null'); } catch { return null; }
}
function localSaveSession(session) {
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
}
function localGetGames() {
  try { return JSON.parse(localStorage.getItem(LOCAL_GAMES_KEY) || '[]'); } catch { return []; }
}
function localSaveGame(game) {
  const games = localGetGames();
  const idx = games.findIndex(g => g.id === game.id);
  if (idx >= 0) games[idx] = game; else games.unshift(game);
  localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(games.slice(0, 50)));
}

// ── Auth helpers ──
async function dbSignUp(email, password, name) {
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
    if (error) throw error;
    await supabase.from('profiles').upsert({ id: data.user.id, name, email, wins: 0, losses: 0 });
    return data.user;
  }
  // Local fallback
  const users = localGetUsers();
  if (users.find(u => u.email === email)) throw new Error('Email already registered');
  const user = { id: 'local_' + Date.now(), email, password, name, wins: 0, losses: 0 };
  users.push(user);
  localSaveUsers(users);
  const session = { user: { id: user.id, email, name } };
  localSaveSession(session);
  return session.user;
}

async function dbSignIn(email, password) {
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  }
  const users = localGetUsers();
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) throw new Error('Invalid email or password');
  const session = { user: { id: user.id, email, name: user.name } };
  localSaveSession(session);
  return session.user;
}

async function dbSignOut() {
  if (supabase) { await supabase.auth.signOut(); return; }
  localSaveSession(null);
}

async function dbGetCurrentUser() {
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    return profile || data.user;
  }
  const session = localGetSession();
  if (!session) return null;
  const users = localGetUsers();
  return users.find(u => u.id === session.user.id) || session.user;
}

// ── Game history ──
async function dbSaveGame(gameData) {
  const user = await dbGetCurrentUser();
  if (!user) return;
  const game = { id: 'g_' + Date.now(), user_id: user.id, ...gameData, created_at: new Date().toISOString() };
  if (supabase) {
    await supabase.from('games').insert(game);
    const col = gameData.result === 'win' ? 'wins' : 'losses';
    await supabase.rpc('increment_stat', { uid: user.id, col });
  } else {
    localSaveGame(game);
    const users = localGetUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      users[idx][gameData.result === 'win' ? 'wins' : 'losses']++;
      localSaveUsers(users);
    }
  }
}

async function dbGetHistory(limit = 10) {
  const user = await dbGetCurrentUser();
  if (!user) return [];
  if (supabase) {
    const { data } = await supabase.from('games').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(limit);
    return data || [];
  }
  return localGetGames().filter(g => g.user_id === user.id).slice(0, limit);
}

async function dbGetStats() {
  const user = await dbGetCurrentUser();
  if (!user) return { wins: 0, losses: 0 };
  if (supabase) {
    const { data } = await supabase.from('profiles').select('wins,losses').eq('id', user.id).single();
    return data || { wins: 0, losses: 0 };
  }
  const users = localGetUsers();
  const u = users.find(x => x.id === user.id);
  return u ? { wins: u.wins || 0, losses: u.losses || 0 } : { wins: 0, losses: 0 };
}

// Initialize on load
initSupabase();
