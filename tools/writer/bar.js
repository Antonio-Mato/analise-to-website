// Writing shortcut for local preview. tools/serve.mjs adds this script to the pages
// it serves, so it never reaches the published site.
(() => {
  const slug = location.pathname.match(/^\/blog\/([a-z0-9-]+)\/$/)?.[1];
  const ready = slug && sessionStorage.getItem('writer-ready') === slug;
  if (ready) sessionStorage.removeItem('writer-ready');

  const host = document.createElement('div');
  host.attachShadow({ mode: 'open' }).innerHTML = `
    <style>
      :host {
        position: fixed;
        z-index: 9000;
        right: 16px;
        bottom: 16px;
        display: grid;
        justify-items: end;
        gap: 10px;
        width: min(100vw - 32px, 25rem);
        pointer-events: none;
        view-transition-name: writer-shortcut; /* stays above a cover growing into place */
      }
      a, .note { pointer-events: auto; }
      a {
        display: inline-flex;
        align-items: center;
        gap: .55rem;
        padding: .7rem 1.1rem .7rem .9rem;
        border-radius: 999px;
        background: #073337;
        color: #fff;
        font-size: .92rem;
        font-weight: 600;
        text-decoration: none;
        box-shadow: 0 18px 36px -16px rgb(4 38 42 / .7);
        transition: background-color .25s;
      }
      a:hover { background: #00666d; }
      a:focus-visible, button:focus-visible { outline: 3px solid #00939d; outline-offset: 3px; }
      svg { width: 1.15em; height: 1.15em; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .note {
        position: relative;
        padding: 1rem 2.6rem 1rem 1.1rem;
        border: 1px solid #dce9ea;
        border-radius: 18px;
        background: #fff;
        color: #33494c;
        font-size: .92rem;
        line-height: 1.5;
        box-shadow: 0 30px 60px -28px rgb(4 38 42 / .55);
        animation: rise .6s .4s cubic-bezier(.16, 1, .3, 1) backwards;
      }
      .note strong { display: block; margin-bottom: .15rem; color: #0c2124; font-size: 1rem; }
      .note code { color: #00666d; font-family: inherit; font-weight: 600; }
      button {
        position: absolute;
        top: .55rem;
        right: .55rem;
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 50%;
        background: none;
        color: #587073;
        cursor: pointer;
      }
      button:hover { background: #eef8f8; color: #00666d; }
      @keyframes rise { from { opacity: 0; transform: translateY(14px); } }
      @media (prefers-reduced-motion: reduce) { .note { animation: none; } }
    </style>
    ${ready ? `<div class="note" role="status">
      <strong>Το άρθρο είναι έτοιμο στον υπολογιστή σας</strong>
      Για να το δουν οι επισκέπτες, ανεβάστε στη φιλοξενία σας τα <code>blog/</code>, <code>index.html</code>, <code>sitemap.xml</code> και <code>assets/img/blog/</code>.
      <button type="button" aria-label="Κλείσιμο"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    </div>` : ''}
    <a href="/write/${slug ? `?article=${slug}` : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>${slug ? 'Επεξεργασία άρθρου' : 'Γράψτε άρθρο'}</a>`;
  host.shadowRoot.querySelector('button')?.addEventListener('click', event => event.target.closest('.note').remove());
  document.body.append(host);
})();
