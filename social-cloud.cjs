const path = require('node:path');
const fs = require('node:fs');
const { safeStorage } = require('electron');

const SUPABASE_URL = 'https://dwwfxzlqxtqiiktnvqfv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_yMqu0koLmyp4ZOAxogYDiw_o9t8UveZ';

module.exports = function registerSocialCloud({ ipcMain, app, getSettings, persistSettings }) {
  let sessionCache = null;
  const sessionPath = () => path.join(app.getPath('userData'), 'social-session.enc');

  function readSession() {
    if (sessionCache) return sessionCache;
    try {
      if (!safeStorage.isEncryptionAvailable()) return null;
      const encrypted = fs.readFileSync(sessionPath());
      sessionCache = JSON.parse(safeStorage.decryptString(encrypted));
      return sessionCache;
    } catch {
      return null;
    }
  }

  function writeSession(value) {
    sessionCache = value || null;
    if (!value) {
      try { fs.rmSync(sessionPath(), { force: true }); } catch {}
      return;
    }
    if (!safeStorage.isEncryptionAvailable()) return;
    const encrypted = safeStorage.encryptString(JSON.stringify(value));
    fs.writeFileSync(sessionPath(), encrypted);
  }

  async function rawRequest(pathname, options = {}) {
    const response = await fetch(`${SUPABASE_URL}${pathname}`, {
      ...options,
      signal: AbortSignal.timeout(10_000),
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'content-type': 'application/json',
        ...(options.headers || {})
      }
    }).catch(() => { throw new Error('O serviço de Amigos está indisponível. Tente novamente em instantes.'); });
    const body = await response.text();
    let data = null;
    try { data = body ? JSON.parse(body) : null; } catch { data = body; }
    if (!response.ok) {
      const message = data?.msg || data?.message || data?.error_description || data?.error || 'Falha ao conectar ao serviço de amigos.';
      throw new Error(String(message));
    }
    return data;
  }

  async function validSession() {
    const current = readSession();
    if (!current?.access_token || !current?.refresh_token) return null;
    if (Number(current.expires_at) > Date.now() + 60_000) return current;
    const refreshed = await rawRequest('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: current.refresh_token })
    });
    if (!refreshed?.access_token) {
      writeSession(null);
      return null;
    }
    const next = {
      access_token: refreshed.access_token,
      refresh_token: refreshed.refresh_token || current.refresh_token,
      expires_at: Date.now() + Number(refreshed.expires_in || 3600) * 1000,
      user: refreshed.user || current.user
    };
    writeSession(next);
    return next;
  }

  async function apiRequest(pathname, { method = 'GET', body, headers = {} } = {}) {
    const session = await validSession();
    if (!session) throw new Error('Entre na sua conta para usar o grupo de amigos.');
    return rawRequest(pathname, {
      method,
      headers: { authorization: `Bearer ${session.access_token}`, ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  }

  function sessionFromAuth(result) {
    if (!result?.access_token || !result?.refresh_token) return null;
    return {
      access_token: result.access_token,
      refresh_token: result.refresh_token,
      expires_at: Date.now() + Number(result.expires_in || 3600) * 1000,
      user: result.user || null
    };
  }

  function activeGroupId() {
    return String(getSettings()?.socialGroupId || '');
  }

  function cleanPack(rawPack) {
    const pack = rawPack && typeof rawPack === 'object' ? rawPack : {};
    const id = String(pack.id || '').trim();
    const title = String(pack.title || '').trim();
    if (!id || !title) throw new Error('Não consegui identificar este pack.');
    return {
      id: id.slice(0, 200),
      title: title.slice(0, 300),
      creator: String(pack.user?.display || pack.user?.username || pack.creator || '').slice(0, 160),
      cover_url: String(pack.thumb || pack.demo?.pack_thumb || pack.cover || '').slice(0, 1000)
    };
  }

  ipcMain.handle('social-get-state', async () => {
    const session = await validSession().catch(() => null);
    const settings = getSettings() || {};
    return {
      configured: true,
      signedIn: Boolean(session?.user?.id),
      email: session?.user?.email || '',
      userId: session?.user?.id || '',
      groupId: session?.user?.id ? String(settings.socialGroupId || '') : '',
      groupName: session?.user?.id ? String(settings.socialGroupName || '') : '',
      inviteCode: session?.user?.id ? String(settings.socialInviteCode || '') : '',
      myDisplayName: String(settings.socialDisplayName || '')
    };
  });

  ipcMain.handle('social-sign-up', async (_event, rawEmail, rawPassword, rawDisplayName) => {
    try {
      const email = String(rawEmail || '').trim().slice(0, 254);
      const password = String(rawPassword || '');
      const displayName = String(rawDisplayName || '').trim().slice(0, 32);
      if (!email || !password || password.length < 8 || !displayName) throw new Error('Informe nome, email e uma senha com pelo menos 8 caracteres.');
      const result = await rawRequest('/auth/v1/signup', {
        method: 'POST',
        body: JSON.stringify({ email, password, data: { display_name: displayName } })
      });
      const session = sessionFromAuth(result);
      if (session) writeSession(session);
      return { ok: true, confirmationRequired: !session, email };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-sign-in', async (_event, rawEmail, rawPassword, rawDisplayName) => {
    try {
      const email = String(rawEmail || '').trim().slice(0, 254);
      const password = String(rawPassword || '');
      const result = await rawRequest('/auth/v1/token?grant_type=password', {
        method: 'POST', body: JSON.stringify({ email, password })
      });
      const session = sessionFromAuth(result);
      if (!session) throw new Error('O Supabase não retornou uma sessão válida.');
      writeSession(session);
      const displayName = String(rawDisplayName || result.user?.user_metadata?.display_name || email.split('@')[0]).trim().slice(0, 32);
      persistSettings({ socialDisplayName: displayName });
      return { ok: true, email };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-sign-out', async () => {
    try {
      const session = readSession();
      if (session?.access_token) await rawRequest('/auth/v1/logout', { method: 'POST', headers: { authorization: `Bearer ${session.access_token}` } }).catch(() => {});
      writeSession(null);
      persistSettings({ socialGroupId: '', socialGroupName: '', socialInviteCode: '', socialDisplayName: '' });
      return { ok: true };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-create-group', async (_event, rawName, rawDisplayName) => {
    try {
      const name = String(rawName || '').trim().slice(0, 48);
      const displayName = String(rawDisplayName || '').trim().slice(0, 32);
      const rows = await apiRequest('/rest/v1/rpc/create_friend_group', { method: 'POST', body: { p_name: name, p_display_name: displayName } });
      const group = Array.isArray(rows) ? rows[0] : rows;
      if (!group?.group_id) throw new Error('Não consegui criar o grupo.');
      persistSettings({ socialGroupId: group.group_id, socialGroupName: group.group_name, socialInviteCode: group.invite_code, socialDisplayName: displayName });
      return { ok: true, groupId: group.group_id, groupName: group.group_name, inviteCode: group.invite_code };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-join-group', async (_event, rawCode, rawDisplayName) => {
    try {
      const inviteCode = String(rawCode || '').trim().slice(0, 64);
      const displayName = String(rawDisplayName || '').trim().slice(0, 32);
      const rows = await apiRequest('/rest/v1/rpc/join_friend_group', { method: 'POST', body: { p_invite_code: inviteCode, p_display_name: displayName } });
      const group = Array.isArray(rows) ? rows[0] : rows;
      if (!group?.group_id) throw new Error('Não consegui entrar no grupo.');
      persistSettings({ socialGroupId: group.group_id, socialGroupName: group.group_name, socialInviteCode: '', socialDisplayName: displayName });
      return { ok: true, groupId: group.group_id, groupName: group.group_name };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-get-activity', async (_event, rawLimit) => {
    try {
      const groupId = activeGroupId();
      if (!groupId) return { ok: true, activity: [] };
      const limit = Math.min(100, Math.max(1, Number(rawLimit) || 50));
      const query = new URLSearchParams({
        select: 'id,display_name,action,pack_id,pack_title,creator,cover_url,created_at',
        group_id: `eq.${groupId}`,
        order: 'created_at.desc',
        limit: String(limit)
      });
      const activity = await apiRequest(`/rest/v1/pack_activity?${query.toString()}`);
      return { ok: true, activity: Array.isArray(activity) ? activity : [] };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-get-my-actions', async () => {
    try {
      const session = await validSession();
      const groupId = activeGroupId();
      if (!session?.user?.id || !groupId) return { ok: true, actions: [] };
      const query = new URLSearchParams({
        select: 'pack_id,action', group_id: `eq.${groupId}`,
        user_id: `eq.${session.user.id}`
      });
      const actions = await apiRequest(`/rest/v1/user_pack_actions?${query.toString()}`);
      return { ok: true, actions: Array.isArray(actions) ? actions : [] };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-toggle-pack-action', async (_event, rawPack, rawAction) => {
    try {
      const groupId = activeGroupId();
      if (!groupId) throw new Error('Entre em um grupo de amigos primeiro.');
      const pack = cleanPack(rawPack);
      const action = rawAction === 'like' ? 'like' : rawAction === 'save' ? 'save' : '';
      if (!action) throw new Error('Ação inválida.');
      const result = await apiRequest('/rest/v1/rpc/toggle_group_pack_action', {
        method: 'POST', body: {
          p_group_id: groupId, p_pack_id: pack.id, p_action: action,
          p_pack_title: pack.title, p_creator: pack.creator, p_cover_url: pack.cover_url
        }
      });
      return { ok: true, active: result === true || result === 'true' };
    } catch (error) { return { ok: false, message: error.message }; }
  });

  ipcMain.handle('social-record-pack-download', async (_event, rawPack, expectedGroupId) => {
    try {
      const groupId = activeGroupId();
      if (!groupId || groupId !== expectedGroupId) return { ok: true, skipped: true };
      const pack = cleanPack(rawPack);
      await apiRequest('/rest/v1/rpc/record_group_download', {
        method: 'POST', body: {
          p_group_id: groupId, p_pack_id: pack.id, p_pack_title: pack.title,
          p_creator: pack.creator, p_cover_url: pack.cover_url
        }
      });
      return { ok: true };
    } catch (error) { return { ok: false, message: error.message }; }
  });
};
