/* Real Supabase Auth/persistence adapter. Official client pinned to 2.117.1.
 * Load vendor/supabase-2.117.1.js first, or inject its createClient export.
 * No administrative key, password, local-login bypass or automatic provisioning.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DriveCloudSync = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const SDK_VERSION = '2.117.1';
  const LANGUAGES = ['en', 'ru', 'uz', 'en-ru', 'en-uz'];
  const KINDS = ['test', 'mistakes', 'lesson', 'personalized'];
  const ID = /^[a-zA-Z0-9.:-]{1,100}$/;
  const validTime = value => Number.isSafeInteger(value) && value > 0;
  const copy = value => JSON.parse(JSON.stringify(value));
  function error(code, message) { const value = new Error(message); value.code = code; return value; }
  function requireValue(condition, code, message) { if (!condition) throw error(code, message); }
  function unwrap(result) {
    if (result?.error) throw error(/\bPROGRESS_RESET\b/.test(result.error.message || '') ? 'PROGRESS_RESET' : result.error.code || 'BACKEND_ERROR', result.error.message || 'The backend request failed.');
    return result?.data;
  }
  function requireGeneration(value) {
    requireValue(Number.isSafeInteger(value) && value >= 0, 'INVALID_GENERATION', 'The last known progress generation is required.');
    return value;
  }
  function invalidAuth(cause) {
    return [401, 403].includes(cause?.status) || ['bad_jwt', 'invalid_jwt', 'invalid_token', 'session_not_found', 'session_expired', 'refresh_token_not_found', 'refresh_token_already_used', 'refresh_token_revoked', 'user_not_found', 'user_banned'].includes(cause?.code);
  }
  function normalizeAttempt(attempt, active = false) {
    requireValue(attempt && ID.test(attempt.id || ''), 'INVALID_ATTEMPT', 'A valid attempt ID is required.');
    const kind = attempt.kind || (attempt.testId === 'mistakes' ? 'mistakes' : 'test');
    const sourceId = attempt.sourceId || attempt.testId;
    requireValue(KINDS.includes(kind) && ID.test(sourceId || ''), 'INVALID_ATTEMPT', 'A valid attempt kind and source are required.');
    requireValue(Array.isArray(attempt.qids) && attempt.qids.length > 0 && attempt.qids.length <= 1139
      && new Set(attempt.qids).size === attempt.qids.length && attempt.qids.every(id => /^\d+-shablon:\d+$/.test(id)), 'INVALID_ATTEMPT', 'Question IDs must be unique bank references.');
    requireValue(Array.isArray(attempt.answers) && attempt.answers.length === attempt.qids.length
      && attempt.answers.every(answer => answer === null || Number.isInteger(answer) && answer >= 0 && answer < 20), 'INVALID_ATTEMPT', 'Answers must align with the questions.');
    requireValue(['learn', 'exam'].includes(attempt.mode) && LANGUAGES.includes(attempt.lang), 'INVALID_ATTEMPT', 'A valid mode and language are required.');
    requireValue(validTime(attempt.startedAt), 'INVALID_ATTEMPT', 'A valid start time is required.');
    const normalized = {
      id: attempt.id, kind, sourceId, testId: attempt.testId || sourceId,
      bankVersion: String(attempt.bankVersion || '1'), mode: attempt.mode, lang: attempt.lang,
      qids: [...attempt.qids], answers: [...attempt.answers], startedAt: attempt.startedAt
    };
    requireValue(/^[a-zA-Z0-9.-]{1,40}$/.test(normalized.bankVersion), 'INVALID_ATTEMPT', 'Invalid question-bank version.');
    if (active) {
      requireValue(Number.isInteger(attempt.current) && attempt.current >= 0 && attempt.current < attempt.qids.length, 'INVALID_ATTEMPT', 'Active question position is invalid.');
      requireValue(attempt.deadline === null || validTime(attempt.deadline) && attempt.deadline >= attempt.startedAt, 'INVALID_ATTEMPT', 'Active deadline is invalid.');
      normalized.current = attempt.current;
      normalized.deadline = attempt.deadline;
    } else {
      requireValue(validTime(attempt.finishedAt) && attempt.finishedAt >= attempt.startedAt, 'INVALID_ATTEMPT', 'A valid completion time is required.');
      normalized.finishedAt = attempt.finishedAt;
      normalized.expired = attempt.expired === true;
    }
    return normalized;
  }
  const stable = value => value && typeof value === 'object'
    ? Array.isArray(value) ? '[' + value.map(stable).join(',') + ']' : '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}'
    : JSON.stringify(value);
  const publicUser = user => user ? { id: user.id, email: user.email || null, displayName: user.user_metadata?.display_name || null, username: user.app_metadata?.drive_username || null, role: user.app_metadata?.drive_role==='admin'?'admin':'student' } : null;
  function create(config = {}, dependencies = {}) {
    const factory = dependencies.createClient || root?.supabase?.createClient;
    let reason = null, client = null;
    let storage = null, authEpoch = 0;
    try { storage = dependencies.storage || root?.localStorage || null; } catch {}
    const authStorageKey = 'drive.supabase.auth';
    const projectUrl = String(config.url || '').replace(/\/+$/, '');
    const studentCacheKey = 'drive.supabase.verified-student:' + encodeURIComponent(projectUrl);
    const clearStudentCache = () => { try { storage?.removeItem(studentCacheKey); } catch {} };
    function cacheStudent(session) {
      // This marker is only an offline UI identity, never authority for a cloud request.
      if (session.user.role !== 'student') { clearStudentCache(); return; }
      try { storage?.setItem(studentCacheKey, JSON.stringify({ version: 1, projectUrl, user: session.user, expiresAt: session.expiresAt, verifiedAt: Date.now() })); } catch {}
    }
    function getCachedStudentSession() {
      try {
        const marker = JSON.parse(storage?.getItem(studentCacheKey) || 'null');
        const persisted = JSON.parse(storage?.getItem(authStorageKey) || 'null');
        if (!marker || marker.version !== 1 || marker.projectUrl !== projectUrl || !validTime(marker.verifiedAt)
          || !marker.user?.id || marker.user.role !== 'student' || !persisted?.access_token
          || persisted.user?.id !== marker.user.id || persisted.user.is_anonymous === true
          || persisted.user.app_metadata?.drive_role === 'admin') return null;
        // Copy only the public fields written after getUser; never copy a token or password.
        return { user: { id: marker.user.id, email: marker.user.email || null, displayName: marker.user.displayName || null,
          username: marker.user.username || null, role: 'student' }, expiresAt: marker.expiresAt || null, verifiedAt: marker.verifiedAt, offline: true };
      } catch { return null; }
    }
    if (!config.url || !config.publishableKey) reason = 'The student backend has not been configured.';
    else if (!/^https:\/\/[^\s]+$/.test(config.url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)) reason = 'A valid HTTPS backend URL and publishable browser key are required.';
    else if (typeof factory !== 'function') reason = 'The pinned Supabase browser client is not loaded.';
    if (!reason) {
      try {
        client = factory(config.url, config.publishableKey, { auth: {
          persistSession: true, autoRefreshToken: true, detectSessionInUrl: true,
          flowType: 'pkce', storageKey: authStorageKey, ...(storage ? { storage } : {})
        } });
      } catch { reason = 'The student backend client could not be initialized.'; }
    }
    const available = () => { if (!client) throw error('BACKEND_UNAVAILABLE', reason); };
    async function verifiedSession() {
      available();
      const epoch = authEpoch;
      try {
        const sessionResult = await client.auth.getSession();
        if (invalidAuth(sessionResult?.error)) clearStudentCache();
        const stored = unwrap(sessionResult)?.session;
        if (!stored) { clearStudentCache(); return null; }
        const userResult = await client.auth.getUser(stored.access_token);
        if (invalidAuth(userResult?.error)) clearStudentCache();
        const user = unwrap(userResult)?.user;
        if (!(user?.id && user.id === stored.user?.id && user.is_anonymous !== true)) {
          clearStudentCache();
          throw error('INVALID_SESSION', 'The student session could not be verified.');
        }
        requireValue(epoch === authEpoch, 'INVALID_SESSION', 'The signed-in session changed during verification.');
        const session = { user: publicUser(user), expiresAt: stored.expires_at || null };
        cacheStudent(session);
        return session;
      } catch (cause) {
        if (invalidAuth(cause)) clearStudentCache();
        throw cause;
      }
    }
    async function authenticatedUser() {
      const session = await verifiedSession();
      requireValue(session?.user?.id, 'AUTH_REQUIRED', 'Sign in to synchronize your progress.');
      return session.user;
    }
    function assertOwner(value, user) {
      for (const field of ['ownerId', 'userId', 'student']) {
        if (value?.[field] !== undefined) requireValue(value[field] === user.id, 'OWNER_MISMATCH', 'This progress belongs to a different student.');
      }
    }
    const attemptFromRow = (row, user) => ({ ...row.payload, ownerId: user.id });
    const scoreFromRow = row => ({ correct: row.correct_count, incorrect: row.incorrect_count, skipped: row.skipped_count, total: row.total_count });
    const progressFromRow = row => ({ ownerId: row.user_id, lessonId: row.lesson_id, contentVersion: row.content_version,
      completedStepIds: row.completed_step_ids, startedAt: row.started_at, updatedAt: row.updated_at, completedAt: row.completed_at });
    return Object.freeze({
      available: !!client, unavailableReason: reason, sdkVersion: SDK_VERSION,
      getSession: verifiedSession,
      getCachedStudentSession,
      async admin(action, args={}) {
        const user=await authenticatedUser();
        requireValue(user.role==='admin','ADMIN_REQUIRED','An administrator account is required.');
        const response=await client.functions.invoke('drive-admin',{body:{...args,action}});
        if(response.error){let body=null;try{body=await response.error.context?.json()}catch{}throw error(body?.error?.code||'ADMIN_REQUEST_FAILED','The admin request could not be completed.');}
        if(response.data?.error)throw error(response.data.error.code||'ADMIN_REQUEST_FAILED','The admin request could not be completed.');
        return response.data;
      },
      async login(identifier, password) {
        available();
        let email = String(identifier || '').trim();
        if (email.toLowerCase() === 'student1') {
          requireValue(config.student1AliasEmail, 'ALIAS_NOT_CONFIGURED', 'Student1 has not yet been connected to a real student account.');
          email = config.student1AliasEmail;
        } else if(email.toLowerCase()==='seanadmin'&&config.adminAliasEmail){email=config.adminAliasEmail;} else if(!email.includes('@')&&config.usernameEmailDomain&&/^[A-Za-z][A-Za-z0-9_-]{2,31}$/.test(email)){email=email.toLowerCase()+'@'+config.usernameEmailDomain;}
        requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && typeof password === 'string' && password.length > 0, 'INVALID_LOGIN', 'Enter your student email or configured username and password.');
        unwrap(await client.auth.signInWithPassword({ email, password }));
        const session = await verifiedSession();
        requireValue(session, 'AUTH_REQUIRED', 'Sign-in did not create a verified session.');
        return session;
      },
      async signup(email, password, displayName) {
        available();
        email = String(email || '').trim();
        displayName = String(displayName || '').trim();
        requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.toLowerCase() !== String(config.student1AliasEmail || '').toLowerCase(), 'INVALID_EMAIL', 'Use your own valid email address.');
        requireValue(typeof password === 'string' && password.length >= 8, 'INVALID_PASSWORD', 'Use at least eight characters for the password.');
        requireValue(displayName.length >= 1 && displayName.length <= 80, 'INVALID_NAME', 'Use a display name between 1 and 80 characters.');
        const authOptions = { data: { display_name: displayName } };
        if (config.emailRedirectTo) authOptions.emailRedirectTo = config.emailRedirectTo;
        const data = unwrap(await client.auth.signUp({ email, password, options: authOptions }));
        const session = data?.session ? await verifiedSession() : null;
        return { session, confirmationRequired: !session };
      },
      async logout() { authEpoch++; clearStudentCache(); available(); unwrap(await client.auth.signOut({ scope: 'local' })); return { signedOut: true }; },
      onAuthStateChange(listener) {
        available();
        requireValue(typeof listener === 'function', 'INVALID_LISTENER', 'An auth listener is required.');
        let sequence = 0, stopped = false;
        const subscription = client.auth.onAuthStateChange(event => {
          const ticket = ++sequence;
          if (event === 'SIGNED_OUT') { authEpoch++; clearStudentCache(); }
          // Leave the SDK's synchronous callback before making another Auth call.
          Promise.resolve().then(() => event === 'SIGNED_OUT' ? null : verifiedSession()).then(session => {
            if (!stopped && ticket === sequence) listener({ event, session, error: null });
          }, cause => { if (!stopped && ticket === sequence) listener({ event, session: null, error: cause }); });
        }).data.subscription;
        return () => { stopped = true; subscription.unsubscribe(); };
      },
      async getProfile() {
        const user = await authenticatedUser();
        return unwrap(await client.from('profiles').select('user_id,display_name,preferred_language,updated_at').eq('user_id', user.id).maybeSingle());
      },
      async getProgressState() {
        await authenticatedUser();
        const rows = unwrap(await client.rpc('drive_get_progress_state', {}));
        const row = Array.isArray(rows) ? rows[0] : rows;
        requireValue(row, 'BACKEND_ERROR', 'The backend did not return the progress state.');
        return { generation: requireGeneration(row.generation), resetAt: row.reset_at || null };
      },
      async resetProgress(expectedGeneration, expectedOwnerId, confirmation) {
        const user = await authenticatedUser();
        requireValue(user.id === expectedOwnerId, 'OWNER_MISMATCH', 'The signed-in student changed before this reset.');
        requireGeneration(expectedGeneration);
        requireValue(confirmation === 'RESET', 'RESET_CONFIRMATION_REQUIRED', 'Confirm the reset before deleting progress.');
        const result = await client.rpc('drive_reset_progress', { p_owner_id: user.id, p_expected_generation: expectedGeneration, p_confirmation: confirmation });
        if (result.error?.code === '40001') throw error('PROGRESS_RESET', 'Progress was already reset on another device. Reload its latest state.');
        const rows = unwrap(result), row = Array.isArray(rows) ? rows[0] : rows;
        requireValue(row, 'BACKEND_ERROR', 'The backend did not return the reset progress state.');
        return { generation: requireGeneration(row.generation), resetAt: row.reset_at || null };
      },
      async saveProfile({ displayName, language, ownerId }) {
        const user = await authenticatedUser();
        if (ownerId) requireValue(user.id === ownerId, 'OWNER_MISMATCH', 'The signed-in student changed before this save.');
        requireValue(typeof displayName === 'string' && displayName.trim().length > 0 && displayName.trim().length <= 80 && LANGUAGES.includes(language), 'INVALID_PROFILE', 'Profile name or language is invalid.');
        return unwrap(await client.from('profiles').upsert({ user_id: user.id, display_name: displayName.trim(), preferred_language: language }, { onConflict: 'user_id' }).select('user_id,display_name,preferred_language,updated_at').single());
      },
      async listAttempts({ offset = 0, limit = 100 } = {}) {
        const user = await authenticatedUser();
        requireValue(Number.isInteger(offset) && offset >= 0 && Number.isInteger(limit) && limit > 0 && limit <= 500, 'INVALID_PAGE', 'Invalid history page.');
        const rows = unwrap(await client.from('attempts').select('attempt_id,payload,correct_count,incorrect_count,skipped_count,total_count').eq('user_id', user.id).order('finished_at', { ascending: false }).order('attempt_id', { ascending: true }).range(offset, offset + limit - 1)) || [];
        return { attempts: rows.map(row => attemptFromRow(row, user)), scores: Object.fromEntries(rows.map(row => [row.attempt_id, scoreFromRow(row)])), nextOffset: rows.length === limit ? offset + limit : null };
      },
      async saveAttempt(attempt, generation = 0) {
        const user = await authenticatedUser();
        assertOwner(attempt, user);
        requireGeneration(generation);
        const payload = normalizeAttempt(attempt);
        const response = await client.from('attempts').insert({ user_id: user.id, attempt_id: payload.id, payload, progress_generation: generation }).select('*').single();
        let row;
        if (response.error?.code === '23505') {
          row = unwrap(await client.from('attempts').select('*').eq('user_id', user.id).eq('attempt_id', payload.id).single());
          requireValue((row?.progress_generation ?? 0) === generation, 'PROGRESS_RESET', 'Progress was reset on another device. Reload its latest state.');
          requireValue(row && stable(row.payload) === stable(payload), 'ATTEMPT_CONFLICT', 'This completed attempt already exists with different answers.');
        } else row = unwrap(response);
        requireValue(row, 'BACKEND_ERROR', 'The backend did not return the saved attempt.');
        return { attempt: attemptFromRow(row, user), score: scoreFromRow(row), duplicate: response.error?.code === '23505' };
      },
      async listLessonProgress() {
        const user = await authenticatedUser();
        const rows = unwrap(await client.from('lesson_progress').select('*').eq('user_id', user.id).order('lesson_id').limit(1000)) || [];
        return rows.map(progressFromRow);
      },
      async saveLessonProgress(progress, generation = 0) {
        const user = await authenticatedUser();
        assertOwner(progress, user);
        requireGeneration(generation);
        requireValue(ID.test(progress.lessonId || '') && Array.isArray(progress.completedStepIds) && progress.completedStepIds.every(id => ID.test(id)), 'INVALID_PROGRESS', 'Lesson progress is invalid.');
        const row = unwrap(await client.from('lesson_progress').upsert({ user_id: user.id, lesson_id: progress.lessonId, content_version: String(progress.contentVersion || '1'),
          completed_step_ids: [...new Set(progress.completedStepIds)], started_at: progress.startedAt || null, progress_generation: generation }, { onConflict: 'user_id,lesson_id,content_version' }).select('*').single());
        return progressFromRow(row);
      },
      async getActiveAttempt() {
        const user = await authenticatedUser();
        const row = unwrap(await client.from('active_attempt').select('payload,revision,updated_at').eq('user_id', user.id).maybeSingle());
        return { attempt: row?.payload ? { ...row.payload, ownerId: user.id } : null, revision: row?.revision || 0, updatedAt: row?.updated_at || null };
      },
      async saveActiveAttempt(attempt, expectedRevision, expectedOwnerId, generation = 0) {
        const user = await authenticatedUser();
        if (expectedOwnerId) requireValue(user.id === expectedOwnerId, 'OWNER_MISMATCH', 'The signed-in student changed before this save.');
        if (attempt) assertOwner(attempt, user);
        requireValue(Number.isSafeInteger(expectedRevision) && expectedRevision >= 0, 'INVALID_REVISION', 'The last known cloud revision is required.');
        requireGeneration(generation);
        const result = await client.rpc('drive_save_active', { p_owner_id: user.id, p_expected_revision: expectedRevision, p_payload: attempt === null ? null : normalizeAttempt(attempt, true), p_generation: generation });
        if (/\bPROGRESS_RESET\b/.test(result.error?.message || '')) unwrap(result);
        if (['PT409', '40001', '23505'].includes(result.error?.code)) throw error('ACTIVE_CONFLICT', 'This test changed on another device. Reload its latest saved state.');
        const rows = unwrap(result), row = Array.isArray(rows) ? rows[0] : rows;
        requireValue(row, 'BACKEND_ERROR', 'The backend did not return the saved active test.');
        return { attempt: row.payload ? { ...row.payload, ownerId: user.id } : null, revision: row.revision, updatedAt: row.updated_at };
      }
    });
  }
  return Object.freeze({ create, normalizeAttempt, SDK_VERSION });
});
