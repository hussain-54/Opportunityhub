export function renderErrorPage(status?: number): string {
  const is404 = status === 404;
  const title = is404 ? "Page not found — FutureBridge" : "This page didn't load — FutureBridge";
  const heading = is404 ? "Page not found" : "This page didn't load";
  const message = is404
    ? "The page you requested does not exist or is no longer available."
    : "Something went wrong on our end. You can try refreshing or head back home.";
  const actions = is404
    ? `<a class="primary" href="/">Go home</a>`
    : `<button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0B1F3A" />
    <meta name="robots" content="noindex,nofollow" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Sora:wght@700&display=swap" rel="stylesheet" />
    <style>
      body { font: 15px/1.5 Inter, system-ui, sans-serif; background: #F7F9FC; color: #142033; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-family: Sora, Inter, sans-serif; font-size: 1.35rem; margin: 0 0 0.5rem; }
      p { color: #5B6B82; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.65rem 1.1rem; border-radius: 0.75rem; font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #0B1F3A; color: #fff; }
      .secondary { background: #fff; color: #0B1F3A; border-color: #E3E8F0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${heading}</h1>
      <p>${message}</p>
      <div class="actions">
        ${actions}
      </div>
    </div>
  </body>
</html>`;
}
