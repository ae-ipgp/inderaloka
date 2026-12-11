/* Inderaloka Cloud Sync — Supabase Auth + Postgres + automatic revision polling.
 * Uses a single private snapshot per authenticated owner. Device UI preferences
 * (theme, open page and game-role selector) remain local to each device.
 */
(function () {
  'use strict';

  const TABLE = 'inderaloka_state_snapshots';
  const LOCAL_KEY = 'inderaloka-ds41'; // Preserve existing v4.1 local data.
  const CLIENT_KEY = 'inderaloka-cloud-client-id';
  const MARKER_PREFIX = 'inderaloka-cloud-marker:';
  let client = null;
  let session = null;
  let user = null;
  let revision = 0;
  let marker = null;
  let channel = null;
  let pendingConflict = null;
  let bootstrapped = false;
  let bootstrappingUser = null;
  let pushing = false;
  let pushTimer = null;
  let autoRetryTimer = null;
  let retryDelayMs = 3000;
  let pendingLocalChanges = false;
  let lastSyncedAt = null;
  let lastForegroundCheck = 0;
  let suspended = false;
  let config = null;
  let statusSnapshot = { label: 'Mod setempat', kind: 'blue', detail: 'Autosimpan setempat aktif · awan belum dikonfigurasi.', state: 'local' };
  let messageSnapshot = { message: '', isError: false };

  const $ = (selector) => document.querySelector(selector);
  const getApp = () => window.InderalokaApp;
  const clone = (value) => JSON.parse(JSON.stringify(value));
  function makeUuid() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
  }

  const clientId = (() => {
    try {
      let id = sessionStorage.getItem(CLIENT_KEY);
      if (!id) {
        id = makeUuid();
        sessionStorage.setItem(CLIENT_KEY, id);
      }
      return id;
    } catch (_) {
      return makeUuid();
    }
  })();

  function fingerprint(state) {
    const copy = clone(state);
    delete copy.ui;
    delete copy.updatedAt;
    return JSON.stringify(copy);
  }

  function markerKey() { return MARKER_PREFIX + (user ? user.id : 'signed-out'); }
  function loadMarker() {
    try { marker = user ? JSON.parse(localStorage.getItem(markerKey()) || 'null') : null; }
    catch (_) { marker = null; }
    return marker;
  }
  function storeMarker(remote, localState) {
    revision = Number(remote.revision || 0);
    marker = {
      ownerId: user ? user.id : null,
      revision,
      fingerprint: fingerprint(localState || remote.payload),
      syncedAt: remote.updated_at || new Date().toISOString()
    };
    if (user) localStorage.setItem(markerKey(), JSON.stringify(marker));
  }

  function setMessage(message, isError = false) {
    messageSnapshot = { message: message || '', isError: Boolean(isError) };
    const el = $('#cloudMessage');
    if (el) {
      el.textContent = message || '';
      el.classList.toggle('red-text', Boolean(isError));
    }
  }

  function inferStatus(label) {
    const value = String(label || '').toLowerCase();
    if (value.includes('konflik')) return 'conflict';
    if (value.includes('offline')) return 'offline';
    if (value.includes('menunggu') || value.includes('belum disegerakkan')) return 'pending';
    if (value.includes('menyegerak') || value.includes('menyambung') || value.includes('pemeriksaan')) return 'syncing';
    if (value.includes('disegerakkan')) return 'synced';
    if (value.includes('ralat') || value.includes('terganggu') || value.includes('sdk')) return 'error';
    if (value.includes('log masuk') || value.includes('belum dikonfigurasi')) return 'setup';
    return 'local';
  }

  function autoModeLabel(configured, status) {
    if (!configured) return 'Belum dikonfigurasi · mod setempat tersedia';
    if (!user) return 'Log masuk untuk mengaktifkan autosegerakan';
    if (!bootstrapped) return 'Sedang menyediakan akaun awan…';
    if (status === 'conflict') return 'Dijeda · pilih versi data untuk menyambung semula';
    if (status === 'offline') return 'Menunggu Internet · perubahan kekal disimpan setempat';
    if (status === 'pending' || status === 'error') return 'Aktif · terdapat perubahan menunggu penghantaran semula';
    if (status === 'syncing') return 'Aktif · perubahan sedang dihantar ke awan';
    return 'Aktif · semua perubahan terkini disegerakkan secara automatik';
  }

  function setStatus(label, kind = 'blue', detail = '', state = '') {
    const badge = $('#cloudStatusBadge');
    const quick = $('#cloudQuickStatus');
    const quickLabel = $('#cloudQuickStatusLabel');
    const saveStatus = $('#saveStatus');
    const detailNode = $('#cloudSyncDetail');
    const autoMode = $('#cloudAutoMode');
    const status = state || inferStatus(label);
    statusSnapshot = { label, kind, detail, state: status };
    if (badge) {
      badge.textContent = label;
      badge.className = 'badge ' + kind + ' cloud-status-badge';
      badge.dataset.state = status;
    }
    if (quick) quick.dataset.state = status;
    if (quickLabel) quickLabel.textContent = label;
    if (saveStatus) saveStatus.textContent = detail || label;
    if (detailNode) detailNode.textContent = detail || label;
    if (autoMode) {
      const configured = Boolean(config && config.url && config.anonKey);
      autoMode.parentElement.parentElement.dataset.state = status;
      autoMode.textContent = autoModeLabel(configured, status);
    }
  }

  function markSynced(remote) {
    pendingLocalChanges = false;
    retryDelayMs = 3000;
    if (autoRetryTimer) { clearTimeout(autoRetryTimer); autoRetryTimer = null; }
    lastSyncedAt = remote?.updated_at || new Date().toISOString();
  }

  function hasLocalChanges() {
    try {
      const local = getApp()?.getState();
      return Boolean(local && marker && fingerprint(local) !== marker.fingerprint);
    } catch (_) { return pendingLocalChanges; }
  }

  function scheduleAutoRetry(reconcile = false) {
    if (autoRetryTimer || !user || !bootstrapped || pendingConflict || !navigator.onLine) return;
    const wait = retryDelayMs;
    retryDelayMs = Math.min(30000, retryDelayMs * 2);
    autoRetryTimer = setTimeout(() => {
      autoRetryTimer = null;
      if (reconcile) reconcileAutomatically('online');
      else flushAutoSave();
    }, wait);
  }

  function renderUI() {
    const configured = Boolean(config && config.url && config.anonKey);
    const login = $('#cloudLoginForm');
    const account = $('#cloudAccountPanel');
    const notice = $('#cloudSetupNotice');
    const conflict = $('#cloudConflictPanel');
    if (!login || !account) return;

    if (notice) {
      if (!configured) {
        notice.innerHTML = 'Sambungan belum dikonfigurasi. Cipta projek Supabase, jalankan <code>backend/supabase/inderaloka-cloud-sync.sql</code>, kemudian tetapkan <code>SUPABASE_URL</code> dan <code>SUPABASE_PUBLISHABLE_KEY</code> dalam Vercel. Untuk pelayan setempat, salin <code>config.example.json</code> kepada <code>config.local.json</code>.';
      } else {
        notice.textContent = 'Sambungan Supabase tersedia. Log masuk dengan alamat e-mel yang sama pada setiap peranti untuk menggunakan satu salinan negara yang disegerakkan.';
      }
    }

    login.hidden = !configured || Boolean(user);
    account.hidden = !user;
    if (conflict) conflict.hidden = !pendingConflict;
    const statusBadge = $('#cloudStatusBadge');
    const quickStatus = $('#cloudQuickStatus');
    const quickStatusLabel = $('#cloudQuickStatusLabel');
    const saveStatus = $('#saveStatus');
    const syncDetail = $('#cloudSyncDetail');
    if (statusBadge) {
      statusBadge.textContent = statusSnapshot.label;
      statusBadge.className = 'badge ' + statusSnapshot.kind + ' cloud-status-badge';
      statusBadge.dataset.state = statusSnapshot.state;
    }
    if (quickStatus) quickStatus.dataset.state = statusSnapshot.state;
    if (quickStatusLabel) quickStatusLabel.textContent = statusSnapshot.label;
    if (saveStatus) saveStatus.textContent = statusSnapshot.detail || statusSnapshot.label;
    if (syncDetail) syncDetail.textContent = statusSnapshot.detail || statusSnapshot.label;
    const cloudMessage = $('#cloudMessage');
    if (cloudMessage) {
      cloudMessage.textContent = messageSnapshot.message;
      cloudMessage.classList.toggle('red-text', messageSnapshot.isError);
    }
    if (user) {
      const email = $('#cloudAccountEmail');
      const rev = $('#cloudRevision');
      if (email) email.textContent = user.email || user.id;
      if (rev) rev.textContent = revision ? 'v' + revision : 'Belum diwujudkan';
    }
    const autoMode = $('#cloudAutoMode');
    if (autoMode) {
      autoMode.parentElement.parentElement.dataset.state = statusSnapshot.state;
      autoMode.textContent = autoModeLabel(configured, statusSnapshot.state);
    }
  }

  async function readConfig() {
    let fromApi = null;
    try {
      const response = await fetch('/api/config', { cache: 'no-store', credentials: 'same-origin' });
      if (response.ok) fromApi = await response.json();
    } catch (_) { /* Local Python server does not provide the Vercel API route. */ }
    if (fromApi && fromApi.configured) return fromApi;

    // Optional local-only JSON config for Python's static server. The file is
    // ignored by Git and Vercel, so it cannot accidentally become a deployment asset.
    try {
      const response = await fetch('/config.local.json', { cache: 'no-store' });
      if (response.ok) {
        const local = await response.json();
        if (local.url && local.anonKey) return { configured: true, ...local };
      }
    } catch (_) { /* No local override is expected on deployed Vercel sites. */ }

    const legacy = window.INDERALOKA_CLOUD_CONFIG || {};
    if (legacy.url && legacy.anonKey) return { configured: true, ...legacy };
    return { configured: false, url: '', anonKey: '' };
  }

  function downloadJson(value, filename) {
    const blob = new Blob([typeof value === 'string' ? value : JSON.stringify(value, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename; link.style.display = 'none';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function localBackup(label = 'before-cloud') {
    const snapshot = localStorage.getItem(LOCAL_KEY);
    if (!snapshot) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const key = 'inderaloka-backup-' + label + '-' + stamp;
    try { localStorage.setItem(key, snapshot); }
    catch (_) {
      throw new Error('Tidak dapat membuat sandaran setempat automatik. Eksport sandaran penuh dahulu dan cuba semula.');
    }
    downloadJson(snapshot, 'Inderaloka-local-backup-' + stamp + '.json');
  }

  function applyRemote(remote, message = 'Data awan dimuat turun dan disimpan pada peranti ini.', makeBackup = false) {
    if (makeBackup) localBackup('pre-cloud-restore');
    suspended = true;
    try {
      getApp().applyRemoteState(remote.payload);
      storeMarker(remote, getApp().getState());
      markSynced(remote);
      pendingConflict = null;
      bootstrapped = true;
      setStatus('Disegerakkan', 'green', 'Awan disegerakkan · ' + new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }));
      setMessage(message);
      renderUI();
    } finally {
      suspended = false;
    }
  }

  function showConflict(remote, reason) {
    pendingConflict = { remote, reason: reason || 'concurrent-change' };
    setStatus('Konflik data', 'red', 'Tindakan diperlukan: pilih versi data.', 'conflict');
    setMessage('Perubahan setempat belum disegerakkan dan terdapat versi awan yang lebih baharu. Tiada data ditimpa.', true);
    renderUI();
    getApp()?.showToast('Konflik penyegerakan dikesan. Buka Tetapan untuk memilih versi yang dikekalkan.', 'error');
  }

  async function fetchRemote() {
    const { data, error } = await client
      .from(TABLE)
      .select('owner_id,payload,revision,updated_at,updated_by,client_id')
      .eq('owner_id', user.id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function writeRemote(expectedRevision, stateToWrite) {
    const payload = clone(stateToWrite);
    delete payload.ui; // Keep theme, active page and simulated role device-specific.
    const { data, error } = await client.rpc('save_inderaloka_state', {
      p_payload: payload,
      p_expected_revision: expectedRevision,
      p_client_id: clientId
    });
    if (error) throw error;
    const result = data || {};
    if (result.status === 'conflict') {
      const row = {
        owner_id: user.id,
        payload: result.payload,
        revision: result.revision,
        updated_at: result.updated_at,
        client_id: result.client_id
      };
      showConflict(row, 'write-conflict');
      return false;
    }
    if (result.status === 'missing') {
      const latest = await fetchRemote();
      if (latest) showConflict(latest, 'row-created-elsewhere');
      else throw new Error('Rekod awan belum tersedia. Cuba segerakkan sekali lagi.');
      return false;
    }
    if (result.status !== 'saved') throw new Error('Respons pangkalan data tidak dikenali.');

    revision = Number(result.revision);
    const current = getApp().getState();
    storeMarker({ revision, updated_at: result.updated_at }, stateToWrite);
    markSynced({ updated_at: result.updated_at });
    setStatus('Disegerakkan', 'green', 'Awan disegerakkan · ' + new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }), 'synced');
    renderUI();
    setMessage('Perubahan berjaya disimpan ke akaun awan anda.');

    // A second local edit may have happened while the network request was running.
    if (fingerprint(current) !== fingerprint(stateToWrite)) queueSave(current);
    return true;
  }

  async function bootstrapAccount() {
    if (!user || bootstrappingUser === user.id || bootstrapped) return;
    bootstrappingUser = user.id;
    setStatus('Menyambung...', 'blue', 'Menyemak salinan awan…');
    renderUI();
    try {
      loadMarker();
      const remote = await fetchRemote();
      const local = getApp().getState();

      if (!remote) {
        revision = 0;
        const ok = await writeRemote(0, local);
        if (ok) {
          bootstrapped = true;
          setMessage('Salinan negara pertama berjaya diwujudkan dalam akaun awan.');
        }
      } else if (!marker) {
        if (getApp().isPristine()) {
          applyRemote(remote, 'Salinan awan sedia ada telah dipulihkan pada peranti baharu.');
        } else {
          showConflict(remote, 'first-link-existing-local-data');
        }
      } else {
        revision = Number(marker.revision || 0);
        const localDirty = fingerprint(local) !== marker.fingerprint;
        if (Number(remote.revision) < revision) {
          showConflict(remote, 'remote-revision-regression');
        } else if (Number(remote.revision) > revision) {
          if (localDirty) showConflict(remote, 'both-sides-changed');
          else applyRemote(remote, 'Versi awan yang lebih baharu telah dimuat turun.');
        } else if (localDirty) {
          await writeRemote(Number(remote.revision), local);
          bootstrapped = !pendingConflict;
        } else {
          revision = Number(remote.revision);
          storeMarker(remote, local);
          markSynced(remote);
          bootstrapped = true;
          setStatus('Disegerakkan', 'green', 'Akaun awan aktif · v' + revision, 'synced');
          setMessage('Peranti ini sudah sepadan dengan salinan awan.');
        }
      }
      if (bootstrapped && !pendingConflict) subscribeToChanges();
    } catch (error) {
      setStatus('Sambungan terganggu', 'red', 'Data setempat masih tersedia.', 'error');
      setMessage(error.message || 'Tidak dapat memulakan penyegerakan awan.', true);
    } finally {
      bootstrappingUser = null;
      renderUI();
    }
  }

  function subscribeToChanges() {
    if (!client || !user) return;
    if (channel) client.removeChannel(channel);
    channel = client.channel('inderaloka-state-' + user.id)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: TABLE, filter: 'owner_id=eq.' + user.id
      }, async (event) => {
        const row = event.new;
        if (!row || row.owner_id !== user.id || row.client_id === clientId) return;
        if (Number(row.revision) <= revision) return;
        const local = getApp().getState();
        const dirty = marker && fingerprint(local) !== marker.fingerprint;
        if (dirty) showConflict(row, 'realtime-conflict');
        else applyRemote(row, 'Perubahan daripada peranti lain telah diterima melalui semakan awan automatik.');
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setMessage('Pemeriksaan awan automatik aktif. Peranti ini menyemak perubahan peranti lain setiap enam saat.');
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setMessage('Pemeriksaan automatik awan terganggu. Cubaan semula akan diteruskan apabila sambungan pulih.', true);
      });
  }

  async function syncNow(options = {}) {
    const manual = Boolean(options.manual);
    if (!user || !bootstrapped) throw new Error('Log masuk dan lengkapkan penyediaan awan dahulu.');
    if (pendingConflict) throw new Error('Selesaikan konflik data sebelum meneruskan.');
    if (!navigator.onLine) {
      pendingLocalChanges = pendingLocalChanges || hasLocalChanges();
      setStatus('Offline', 'orange', 'Data disimpan pada peranti ini. Autosegerakan akan bersambung apabila Internet pulih.', 'offline');
      return false;
    }
    if (manual) setStatus('Pemeriksaan manual…', 'blue', 'Memeriksa kesepadanan awan dan peranti…', 'syncing');
    const remote = await fetchRemote();
    if (!remote) {
      const ok = await writeRemote(0, getApp().getState());
      if (ok) markSynced({ updated_at: new Date().toISOString() });
      return ok;
    }
    const local = getApp().getState();
    const dirty = !marker || fingerprint(local) !== marker.fingerprint;
    if (Number(remote.revision) < revision) {
      showConflict(remote, 'remote-revision-regression');
      return false;
    }
    if (Number(remote.revision) > revision && !dirty) {
      applyRemote(remote, 'Salinan awan terkini dimuat turun.');
      subscribeToChanges();
      return true;
    }
    if (Number(remote.revision) > revision && dirty) {
      showConflict(remote, manual ? 'manual-sync-conflict' : 'automatic-reconnect-conflict');
      return false;
    }
    if (dirty) {
      const ok = await writeRemote(Number(remote.revision), local);
      if (ok) markSynced({ updated_at: new Date().toISOString() });
      return ok;
    }
    markSynced(remote);
    setStatus('Disegerakkan', 'green', manual ? 'Awan dan peranti sudah sepadan.' : 'Autosegerakan aktif · semua perubahan terkini.', 'synced');
    if (manual) setMessage('Tiada perubahan baharu untuk disegerakkan.');
    return true;
  }

  async function flushAutoSave() {
    clearTimeout(pushTimer);
    pushTimer = null;
    if (!user || !bootstrapped || suspended || pendingConflict) return;
    if (!navigator.onLine) {
      pendingLocalChanges = pendingLocalChanges || hasLocalChanges();
      setStatus('Offline', 'orange', 'Perubahan menunggu rangkaian. Data setempat selamat disimpan.', 'offline');
      return;
    }
    if (pushing) return;
    const local = clone(getApp().getState());
    if (marker && fingerprint(local) === marker.fingerprint) {
      pendingLocalChanges = false;
      setStatus('Disegerakkan', 'green', 'Autosegerakan aktif · semua perubahan terkini.', 'synced');
      return;
    }
    pushing = true;
    pendingLocalChanges = true;
    setStatus('Menyegerakkan…', 'blue', 'Menghantar perubahan ke awan secara automatik…', 'syncing');
    try {
      const ok = await writeRemote(revision, local);
      if (ok) {
        const latest = getApp().getState();
        pendingLocalChanges = Boolean(marker && fingerprint(latest) !== marker.fingerprint);
        if (pendingLocalChanges && !pendingConflict) {
          setStatus('Menunggu penghantaran', 'blue', 'Terdapat suntingan baharu; autosegerakan akan menyambung.', 'pending');
        }
      }
    } catch (error) {
      pendingLocalChanges = true;
      if (!navigator.onLine) {
        setStatus('Offline', 'orange', 'Perubahan menunggu rangkaian. Data setempat selamat disimpan.', 'offline');
      } else {
        setStatus('Belum disegerakkan', 'red', 'Perubahan masih disimpan pada peranti ini; cubaan semula automatik dijadualkan.', 'pending');
      }
      setMessage(error.message || 'Penyegerakan automatik gagal. Sistem akan mencuba semula.', true);
      scheduleAutoRetry();
    } finally {
      pushing = false;
      if (pendingLocalChanges && !pendingConflict && navigator.onLine && !autoRetryTimer) {
        const latest = getApp().getState();
        if (marker && fingerprint(latest) !== marker.fingerprint) {
          clearTimeout(pushTimer);
          pushTimer = setTimeout(flushAutoSave, 350);
        } else pendingLocalChanges = false;
      }
    }
  }

  function queueSave(state) {
    if (suspended) return;
    clearTimeout(pushTimer);
    pendingLocalChanges = true;
    if (!user || !bootstrapped) {
      if (!navigator.onLine) {
        setStatus('Offline', 'orange', 'Autosimpan setempat aktif; perubahan menunggu log masuk dan rangkaian.', 'offline');
      } else if (user) {
        setStatus('Menyediakan autosegerakan…', 'blue', 'Perubahan disimpan setempat sementara akaun awan disediakan.', 'syncing');
      } else if (config?.url) {
        setStatus('Belum log masuk', 'blue', 'Autosimpan setempat aktif · log masuk untuk autosegerakan.', 'setup');
      } else {
        setStatus('Mod setempat', 'blue', 'Autosimpan setempat aktif · awan belum dikonfigurasi.', 'local');
      }
      return;
    }
    if (pendingConflict) return;
    if (!navigator.onLine) {
      setStatus('Offline', 'orange', 'Perubahan menunggu rangkaian. Data setempat selamat disimpan.', 'offline');
      return;
    }
    setStatus('Menunggu penghantaran', 'blue', 'Autosegerakan akan menghantar perubahan secara automatik.', 'pending');
    pushTimer = setTimeout(flushAutoSave, 900);
  }

  function reconcileAutomatically(source = 'background') {
    if (!user || !bootstrapped || pendingConflict || !navigator.onLine || pushing) return;
    const now = Date.now();
    if (source !== 'online' && now - lastForegroundCheck < 5000) return;
    lastForegroundCheck = now;
    syncNow().catch((error) => {
      pendingLocalChanges = pendingLocalChanges || hasLocalChanges();
      setStatus('Sambungan terganggu', 'red', 'Pemeriksaan automatik akan dicuba semula apabila rangkaian tersedia.', 'error');
      setMessage(error.message || 'Pemeriksaan autosegerakan gagal.', true);
      scheduleAutoRetry(true);
    });
  }

  async function useCloudVersion() {
    if (!pendingConflict) return;
    const remote = pendingConflict.remote;
    applyRemote(remote, 'Versi awan dipilih. Salinan setempat terdahulu disimpan sebagai sandaran.', true);
    subscribeToChanges();
  }

  async function keepLocalVersion() {
    if (!pendingConflict) return;
    const remoteRevision = Number(pendingConflict.remote.revision || 0);
    const local = getApp().getState();
    const remoteBackupKey = 'inderaloka-backup-cloud-before-overwrite-' + new Date().toISOString().replace(/[:.]/g, '-');
    try { localStorage.setItem(remoteBackupKey, JSON.stringify(pendingConflict.remote)); }
    catch (_) { throw new Error('Tidak dapat menyimpan sandaran versi awan. Muat turun versi awan dahulu sebelum menggantikannya.'); }
    downloadJson(pendingConflict.remote, 'Inderaloka-cloud-before-overwrite-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json');
    pendingConflict = null;
    renderUI();
    const ok = await writeRemote(remoteRevision, local);
    if (ok) {
      bootstrapped = true;
      subscribeToChanges();
      getApp().showToast('Versi peranti ini berjaya menggantikan salinan awan.', 'success');
    }
  }

  async function downloadCloud() {
    if (!user) throw new Error('Log masuk dahulu.');
    const remote = await fetchRemote();
    if (!remote) throw new Error('Belum ada salinan awan untuk akaun ini.');
    applyRemote(remote, 'Salinan awan dimuat turun. Sandaran setempat terdahulu disimpan.', true);
    subscribeToChanges();
  }

  async function handleAction(action) {
    try {
      if (action === 'sync-now') await syncNow({ manual: true });
      else if (action === 'download-cloud') await downloadCloud();
      else if (action === 'sign-out') {
        const { error } = await client.auth.signOut();
        if (error) throw error;
      } else if (action === 'conflict-cloud') await useCloudVersion();
      else if (action === 'conflict-local') await keepLocalVersion();
    } catch (error) {
      setMessage(error.message || 'Tindakan awan gagal.', true);
      getApp()?.showToast(error.message || 'Tindakan awan gagal.', 'error');
    }
  }

  async function onLogin(event) {
    event.preventDefault();
    const email = ($('#cloudEmailInput')?.value || '').trim();
    if (!email) return;
    const button = $('#cloudLoginButton');
    if (button) { button.disabled = true; button.textContent = 'Menghantar…'; }
    try {
      const redirectTo = location.origin + location.pathname;
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo, shouldCreateUser: true }
      });
      if (error) throw error;
      setMessage('Pautan log masuk dihantar. Buka e-mel pada peranti ini dan lengkapkan pengesahan. Pastikan URL portal dibenarkan dalam tetapan Authentication Supabase.');
      getApp()?.showToast('Pautan log masuk dihantar ke e-mel.', 'success');
    } catch (error) {
      setMessage(error.message || 'Tidak dapat menghantar pautan log masuk.', true);
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Hantar pautan log masuk'; }
    }
  }

  function onAuthStateChange(event, nextSession) {
    if (event === 'SIGNED_OUT' || !nextSession) {
      session = null; user = null; revision = 0; marker = null; pendingConflict = null;
      bootstrapped = false; bootstrappingUser = null; pendingLocalChanges = false;
      clearTimeout(pushTimer); clearTimeout(autoRetryTimer); autoRetryTimer = null;
      if (channel) { client.removeChannel(channel); channel = null; }
      setStatus('Log keluar', 'blue', 'Autosimpan setempat aktif · log masuk untuk autosegerakan.', 'setup');
      setMessage('Log keluar daripada awan. Data setempat tidak dipadamkan.');
      renderUI();
      return;
    }
    const nextUserId = nextSession.user.id;
    if (user && user.id !== nextUserId) {
      if (channel && client) client.removeChannel(channel);
      channel = null; bootstrapped = false; bootstrappingUser = null;
      pendingConflict = null; revision = 0; marker = null; pendingLocalChanges = false;
      clearTimeout(pushTimer); clearTimeout(autoRetryTimer); autoRetryTimer = null;
    }
    session = nextSession;
    user = nextSession.user;
    if (bootstrapped && marker && marker.ownerId === user.id) return;
    bootstrapAccount();
  }

  async function init() {
    config = await readConfig();
    if (!config.url || !config.anonKey) {
      setStatus('Mod setempat', 'blue', 'Autosimpan setempat aktif · awan belum dikonfigurasi.', 'local');
      setMessage('Aplikasi berfungsi setempat. Lengkapkan persediaan Supabase untuk mengaktifkan penyegerakan rentas peranti.');
      renderUI();
      return;
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      setStatus('Klien awan tidak tersedia', 'red', 'Autosimpan setempat aktif · muat semula aset aplikasi.', 'error');
      setMessage('Klien Supabase setempat tidak dapat dimuatkan. Pastikan supabase-client.js berjaya dimuatkan daripada domain portal.', true);
      renderUI();
      return;
    }

    client = window.supabase.createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    client.auth.onAuthStateChange((event, nextSession) => {
      // Defer Supabase calls outside the auth callback to avoid holding its internal lock.
      setTimeout(() => onAuthStateChange(event, nextSession), 0);
    });
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (data.session) await onAuthStateChange('INITIAL_SESSION', data.session);
    else {
      setStatus('Belum log masuk', 'blue', 'Autosimpan setempat aktif · log masuk untuk autosegerakan.', 'setup');
      setMessage('Gunakan alamat e-mel yang sama pada semua peranti.');
    }
    renderUI();
  }

  document.addEventListener('submit', (event) => {
    if (event.target && event.target.id === 'cloudLoginForm') onLogin(event);
  });
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cloud-action]');
    if (button) handleAction(button.dataset.cloudAction);
  });

  window.addEventListener('offline', () => {
    if (user && bootstrapped) {
      pendingLocalChanges = pendingLocalChanges || hasLocalChanges();
      setStatus('Offline', 'orange', pendingLocalChanges ? 'Perubahan menunggu rangkaian. Data setempat selamat disimpan.' : 'Tidak bersambung ke Internet. Autosegerakan disambung semula apabila talian pulih.', 'offline');
    }
  });
  window.addEventListener('online', () => {
    if (autoRetryTimer) { clearTimeout(autoRetryTimer); autoRetryTimer = null; }
    retryDelayMs = 3000;
    if (user && bootstrapped && !pendingConflict) {
      setStatus('Menyambung semula…', 'blue', 'Internet kembali tersedia · memeriksa perubahan awan.', 'syncing');
      reconcileAutomatically('online');
    }
  });
  window.addEventListener('focus', () => reconcileAutomatically('focus'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reconcileAutomatically('visible');
  });

  window.InderalokaCloud = {
    queueSave,
    renderUI,
    syncNow,
    getStatus: () => ({ configured: Boolean(config?.url), authenticated: Boolean(user), bootstrapped, revision, pendingConflict: Boolean(pendingConflict), pendingLocalChanges, autoSync: Boolean(user && bootstrapped), lastSyncedAt, online: navigator.onLine })
  };

  init().catch((error) => {
    setStatus('Ralat konfigurasi', 'red', 'Autosimpan setempat aktif · semak konfigurasi Supabase.', 'error');
    setMessage(error.message || 'Penyegerakan awan tidak dapat dimulakan.', true);
  });
})();
