import { DOCS_PATH } from './api-docs.constants';

/**
 * Página de login da documentação (/docs/login), com o visual do Scalar: mesmas cores,
 * fonte, bordas e o verde da marca como destaque, nos temas claro e escuro.
 * Não tem dado dinâmico: o HTML é o mesmo para todos, sem nada vindo da requisição.
 */
export function loginPage(): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Entrar · HairTech API - Docs</title>
  <link rel="icon" href="${DOCS_PATH}/assets/icon.svg" type="image/svg+xml">
  <script>
    // Tema antes de pintar a página: o escolhido aqui, ou o do sistema
    (function () {
      var saved = localStorage.getItem('hairtech-docs-theme');
      var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.className = dark ? 'dark-mode' : 'light-mode';
    })();
  </script>
  <style>
    .light-mode {
      --bg-1: #fff; --bg-2: #f6f6f6; --bg-3: #e7e7e7;
      --color-1: #1b1b1b; --color-2: #707070; --color-3: #8e8e8e;
      --border: #dfdfdf; --accent: #1F3D34; --on-accent: #fff;
      --red: #e5484d; --red-bg: rgba(229, 72, 77, 0.08);
      color-scheme: light;
    }
    .dark-mode {
      --bg-1: #0f0f0f; --bg-2: #1a1a1a; --bg-3: #272727;
      --color-1: #e7e7e7; --color-2: #a4a4a4; --color-3: #797979;
      --border: #2d2d2d; --accent: #7FB59F; --on-accent: #0f0f0f;
      --red: #ff6369; --red-bg: rgba(255, 99, 105, 0.1);
      color-scheme: dark;
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body { height: 100%; }
    body {
      margin: 0;
      background: var(--bg-1);
      color: var(--color-1);
      font-family: -apple-system-body, ui-sans-serif, -apple-system, system-ui, "Segoe UI", "Helvetica", "Arial", sans-serif;
      font-size: 14px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      display: flex;
      flex-direction: column;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 48px;
      padding: 0 16px;
      border-bottom: 1px solid var(--border);
      color: var(--color-2);
      font-size: 13px;
    }
    header strong { color: var(--color-1); font-weight: 600; }
    main {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 16px;
    }
    .card {
      width: 100%;
      max-width: 400px;
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
      background: var(--bg-1);
    }
    .card-header {
      padding: 10px 14px;
      background: var(--bg-2);
      border-bottom: 1px solid var(--border);
      font-size: 13px;
      font-weight: 600;
    }
    .card-body { padding: 24px 20px 20px; }
    .logo { display: block; width: 180px; height: auto; border-radius: 3px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 20px; font-weight: 600; line-height: 1.3; }
    .subtitle { margin: 4px 0 20px; color: var(--color-2); }
    label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 500; }
    .field { margin-bottom: 14px; }
    input {
      width: 100%;
      height: 36px;
      padding: 0 10px;
      border: 1px solid var(--border);
      border-radius: 3px;
      background: var(--bg-1);
      color: var(--color-1);
      font: inherit;
      outline: none;
      transition: border-color 0.1s, box-shadow 0.1s;
    }
    input::placeholder { color: var(--color-3); }
    input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent); }
    .password { position: relative; }
    .password input { padding-right: 38px; }
    .reveal {
      position: absolute;
      top: 50%;
      right: 4px;
      transform: translateY(-50%);
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: 0;
      border-radius: 3px;
      background: transparent;
      color: var(--color-3);
      cursor: pointer;
    }
    .reveal:hover { color: var(--color-1); background: var(--bg-2); }
    .reveal:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .reveal svg { width: 16px; height: 16px; }
    .reveal .eye-off, .reveal[aria-pressed="true"] .eye { display: none; }
    .reveal[aria-pressed="true"] .eye-off { display: block; }
    button[type="submit"] {
      width: 100%;
      height: 36px;
      margin-top: 6px;
      border: 0;
      border-radius: 3px;
      background: var(--accent);
      color: var(--on-accent);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    button[type="submit"]:hover { filter: brightness(1.1); }
    button[type="submit"]:disabled { opacity: 0.6; cursor: default; filter: none; }
    .error {
      display: none;
      margin-bottom: 14px;
      padding: 8px 10px;
      border: 1px solid color-mix(in srgb, var(--red) 35%, transparent);
      border-radius: 3px;
      background: var(--red-bg);
      color: var(--red);
      font-size: 13px;
    }
    .error.visible { display: block; }
    .hint { margin: 16px 0 0; color: var(--color-3); font-size: 12px; text-align: center; }
    .theme {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border: 1px solid var(--border);
      border-radius: 3px;
      background: var(--bg-1);
      color: var(--color-2);
      cursor: pointer;
    }
    .theme:hover { color: var(--color-1); background: var(--bg-2); }
    .theme svg { width: 14px; height: 14px; }
    .dark-mode .sun, .light-mode .moon { display: none; }
  </style>
</head>
<body>
  <header>
    <span><strong>HairTech API</strong> · Documentação</span>
    <button class="theme" type="button" id="theme" aria-label="Alternar tema claro e escuro">
      <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
    </button>
  </header>
  <main>
    <div class="card">
      <div class="card-header">Acesso restrito</div>
      <div class="card-body">
        <img class="logo" src="${DOCS_PATH}/assets/logo-green.svg" alt="HairTech Studio 1.0">
        <h1>Documentação da API</h1>
        <p class="subtitle">Entre com uma conta de administrador do HairTech.</p>
        <form id="login" novalidate>
          <div class="error" id="error" role="alert"></div>
          <div class="field">
            <label for="email">E-mail</label>
            <input id="email" name="email" type="email" autocomplete="username" placeholder="admin@exemplo.com" required autofocus>
          </div>
          <div class="field">
            <label for="password">Senha</label>
            <div class="password">
              <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Sua senha" required>
              <button class="reveal" type="button" id="reveal" aria-label="Mostrar senha" aria-pressed="false" aria-controls="password">
                <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.2A9.6 9.6 0 0 1 12 4c6.4 0 10 8 10 8a17.6 17.6 0 0 1-2.2 3.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m2 2 20 20"/></svg>
              </button>
            </div>
          </div>
          <button type="submit" id="submit">Entrar</button>
        </form>
        <p class="hint">O acesso fica registrado na auditoria.</p>
      </div>
    </div>
  </main>
  <script>
    document.getElementById('theme').addEventListener('click', function () {
      var dark = document.documentElement.className !== 'dark-mode';
      document.documentElement.className = dark ? 'dark-mode' : 'light-mode';
      localStorage.setItem('hairtech-docs-theme', dark ? 'dark' : 'light');
    });

    var reveal = document.getElementById('reveal');
    reveal.addEventListener('click', function () {
      var input = document.getElementById('password');
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      reveal.setAttribute('aria-pressed', String(show));
      reveal.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
      input.focus();
    });

    var form = document.getElementById('login');
    var error = document.getElementById('error');
    var submit = document.getElementById('submit');

    function showError(message) {
      error.textContent = message;
      error.classList.add('visible');
    }

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      error.classList.remove('visible');
      var email = form.email.value.trim();
      var password = form.password.value;
      if (!email || !password) {
        showError('Informe o e-mail e a senha.');
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Entrando…';
      try {
        var response = await fetch('${DOCS_PATH}/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ email: email, password: password }),
        });
        if (response.ok) {
          location.replace('${DOCS_PATH}');
          return;
        }
        var body = await response.json().catch(function () { return {}; });
        var message = Array.isArray(body.message) ? body.message[0] : body.message;
        showError(message || 'Não foi possível entrar. Tente novamente.');
      } catch (e) {
        showError('Sem conexão com a API. Tente novamente.');
      } finally {
        submit.disabled = false;
        submit.textContent = 'Entrar';
      }
    });
  </script>
</body>
</html>`;
}
