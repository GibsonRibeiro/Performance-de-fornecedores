'use strict';

(() => {
  const screen = document.getElementById('login');
  const form = document.getElementById('login-form');
  const email = document.getElementById('login-email');
  const password = document.getElementById('login-password');
  const show = document.getElementById('show-password');
  const submit = document.getElementById('login-submit');
  const status = document.getElementById('login-status');
  const areas = ['portal-bar', 'app', 'portal-footer'].map(id => document.getElementById(id));
  const preview = document.getElementById('access-check');
  const storageKey = 'linshalm-compras-auth';
  const profiles = { administrador: 'Administrador', comprador: 'Comprador', diretoria: 'Diretoria' };
  let openedFor = null;
  let exiting = false;
  let client;

  function message(text, isError = false) {
    status.textContent = text;
    status.classList.toggle('error', isError);
  }
  function hidePassword() {
    password.type = 'password';
    show.textContent = 'Mostrar';
    show.setAttribute('aria-pressed', 'false');
  }
  show.addEventListener('click', () => {
    if (password.type === 'text') hidePassword();
    else {
      password.type = 'text';
      show.textContent = 'Ocultar';
      show.setAttribute('aria-pressed', 'true');
    }
  });
  form.addEventListener('submit', login);

  try {
    client = window.supabase.createClient('https://ylldnlmptfeonvrueoke.supabase.co', 'sb_publishable_BBHqYdMh-GcJ5CEtyy9EUw_3VcM78Ry', {
      auth: { storage: sessionStorage, storageKey, detectSessionInUrl: false, persistSession: true }
    });
  } catch {
    message('O serviço de login não carregou. Confira a conexão e recarregue a página.', true);
    return;
  }

  function clearScreen() {
    areas.forEach(area => { area.hidden = true; });
    if (preview) preview.hidden = true;
    document.getElementById('app').replaceChildren();
  }

  async function signOut() {
    if (exiting) return;
    exiting = true;
    clearScreen();
    screen.hidden = false;
    submit.disabled = true;
    message('Encerrando a sessão…');
    try {
      await client.auth.signOut({ scope: 'local' });
    } finally {
      sessionStorage.removeItem(storageKey);
      location.reload();
    }
  }
  document.getElementById('portal-exit').addEventListener('click', signOut);
  document.getElementById('check-exit')?.addEventListener('click', signOut);

  async function authorize() {
    const { data, error } = await client.auth.getUser();
    const user = data?.user;
    const role = user?.app_metadata?.perfil_linshalm;
    if (error || !user?.id || !user.email_confirmed_at || !Object.hasOwn(profiles, role)) {
      await client.auth.signOut({ scope: 'local' });
      message('Esta conta ainda não tem acesso ao portal. Consulte o administrador.', true);
      return;
    }
    if (exiting) return;
    if (openedFor && openedFor !== user.id) return signOut();
    if (openedFor) return;
    openedFor = user.id;
    screen.hidden = true;
    if (preview) {
      document.getElementById('check-person').textContent = user.email + ' · ' + profiles[role];
      preview.hidden = false;
      return;
    }
    window.PortalCompras = Object.freeze({ client, role, userId: user.id });
    const script = document.createElement('script');
    script.src = 'app.js?v=20261218-acesso';
    script.onerror = () => {
      const notice = document.createElement('p');
      notice.textContent = 'Falha ao carregar o painel. Recarregue a página.';
      document.getElementById('app').replaceChildren(notice);
    };
    areas.forEach(area => { area.hidden = false; });
    document.head.appendChild(script);
  }

  async function login(event) {
    event.preventDefault();
    if (submit.disabled || openedFor) return;
    submit.disabled = true;
    message('Verificando acesso…');
    hidePassword();
    try {
      const credentials = { email: email.value.trim(), password: password.value };
      password.value = '';
      const result = await client.auth.signInWithPassword(credentials);
      if (result.error) {
        if (result.error.status === 429) message('Muitas tentativas. Aguarde um pouco e tente novamente.', true);
        else if (!result.error.status || result.error.status >= 500) message('Serviço indisponível. Tente novamente em instantes.', true);
        else message('Confira o e-mail e a senha e tente novamente.', true);
        return;
      }
      await authorize();
    } catch {
      message('Falha ao validar o acesso. Verifique a conexão e tente novamente.', true);
    } finally {
      if (!exiting) submit.disabled = false;
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    if (openedFor && !exiting && (!session || session.user.id !== openedFor)) {
      clearScreen();
      location.reload();
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  window.addEventListener('pagehide', event => {
    if (event.persisted) clearScreen();
  });
  async function restore() {
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session) await authorize();
      else message('');
    } catch {
      message('Sessão indisponível. Entre novamente.', true);
    } finally {
      if (!exiting) submit.disabled = false;
    }
  }
  restore();
})();
