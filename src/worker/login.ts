function page(error: boolean, action: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="color-scheme" content="dark">
  <title>Office</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%231a1a1a'/%3E%3Crect x='2' y='2' width='28' height='28' rx='3' fill='none' stroke='%23c8c8c8' stroke-width='1.5'/%3E%3C/svg%3E">
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      background: #161513;
      color: #e7e1d6;
      font-family: "Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif;
    }
    main { width: min(22rem, calc(100% - 2rem)); }
    .kicker {
      margin: 0 0 0.35rem;
      font-family: "Segoe UI", system-ui, sans-serif;
      font-size: 0.72rem;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #9c9486;
    }
    h1 { margin: 0 0 1.25rem; font-size: 2.4rem; font-weight: 500; letter-spacing: 0.04em; }
    label {
      display: block;
      margin-bottom: 0.4rem;
      font-family: "Segoe UI", system-ui, sans-serif;
      font-size: 0.82rem;
      color: #b7b0a3;
    }
    input {
      width: 100%;
      background: #221f1b;
      color: #f3efe6;
      border: 1px solid #3c3832;
      border-radius: 2px;
      padding: 0.75rem 0.8rem;
      font: 16px/1.3 "Segoe UI", system-ui, sans-serif;
    }
    input:focus { outline: 2px solid #8d8374; outline-offset: 1px; }
    button {
      margin-top: 0.85rem;
      background: #2a2622;
      color: #f0eadf;
      border: 1px solid #5c564c;
      border-radius: 999px;
      padding: 0.55rem 1.1rem;
      font: 600 14px/1 "Segoe UI", system-ui, sans-serif;
      letter-spacing: 0.04em;
      cursor: pointer;
    }
    button:focus-visible { outline: 2px solid #c8bba6; outline-offset: 2px; }
    .err {
      margin: 0 0 0.9rem;
      color: #e0b8a4;
      font-family: "Segoe UI", system-ui, sans-serif;
      font-size: 0.92rem;
    }
  </style>
</head>
<body>
  <main>
    <p class="kicker">Floor</p>
    <h1>Office</h1>
    ${error ? '<p class="err">That password is not right.</p>' : ""}
    <form method="post" action="${action}">
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
      <button type="submit">Enter</button>
    </form>
  </main>
</body>
</html>`;
}

export function loginHtml(error: boolean, simulate: boolean): Response {
  const action = simulate ? "/api/login?simulate=1" : "/api/login";
  return new Response(page(error, action), {
    status: error ? 401 : 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "x-frame-options": "DENY",
    },
  });
}
