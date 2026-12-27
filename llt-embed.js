/* Loose Leaf Transmissions: one Wix custom element (tag name: llt-embed).
   It looks at the page's address, loads the matching page from GitHub,
   and keeps the address in step (#week-2026-12-21, #ep-206, ...) so any view can be linked.
   On a computer the page fills the window under the menu and scrolls inside it.
   On a phone the frame is as tall as its content, so the whole Wix page scrolls as usual, and the tabs
   and the player are drawn here, over the page, because nothing inside the frame can stay in place. */
(() => {
  const FROM = 'https://tylerkline-mus.github.io', BASE = FROM + '/LooseLeafTransmissions/';
  const PAGES = {
    micromaker: ['micro-maker.html?v=5', 'micro/Maker episodes', 'Jost', '#e9ae4a'],
    livingclassicalradio: ['living-classical.html?v=8', 'Living Classical', 'Quicksand', '#b8345f'],
    'living-classical-episodes': ['living-classical.html?v=8&only=episodes', 'Living Classical episodes and playlists', 'Quicksand', '#b8345f']
  };
  PAGES.livingclassical = PAGES.livingclassicalradio;                         // works at either address
  const good = h => /^#[a-z0-9-]+$/i.test(h) ? h : '';
  const ICON = { play: 'M3 1l11 7-11 7z', pause: 'M3 1h4v14H3zM9 1h4v14H9z', next: 'M2 1l9 7-9 7zM12 1h2v14h-2z' };
  const svg = p => `<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="${p}"/></svg>`;
  const css = (font, on) => `
.llt-o,.llt-o *{box-sizing:border-box}.llt-o{position:fixed;left:0;right:0;z-index:99990;font:500 16px/1.35 ${font},sans-serif;color:#1a1a1a;-webkit-text-size-adjust:100%}.llt-o[hidden]{display:none!important}
.llt-o button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer}.llt-o button:focus-visible,.llt-o input:focus-visible{outline:3px solid ${on};outline-offset:2px}
.llt-tabs{top:0;background:#fff;border-bottom:1px solid #dedede;display:flex;justify-content:space-between;align-items:stretch;padding:0 14px}
.llt-tabs button{height:46px;min-width:38px;font-size:15px;color:#555;white-space:nowrap;border-bottom:3px solid transparent}.llt-tabs button[aria-pressed=true]{color:#1a1a1a;border-color:${on}}.llt-tabs svg{display:block;margin:auto}
@media(max-width:350px){.llt-tabs{padding:0 10px}.llt-tabs button{min-width:0;font-size:12.5px;letter-spacing:-.01em}}
.llt-bar{bottom:0;background:#14383a;color:#fff;padding:6px 16px calc(10px + env(safe-area-inset-bottom));display:grid;grid-template:"s s f f" 34px "m t n x" auto "m u n x" auto/48px minmax(0,1fr) 44px 48px;gap:0 8px;align-items:center}
.llt-bar .m{grid-area:m;width:48px;height:48px;border-radius:50%;background:#e9ae4a;color:#1a1a1a;display:grid;place-items:center}.llt-bar .n{grid-area:n;width:44px;height:44px;display:grid;place-items:center}.llt-bar .n:disabled{opacity:.35}
.llt-bar .x{grid-area:x;height:44px;border:1px solid #7fa09b;border-radius:3px;text-align:center}.llt-bar input{grid-area:s;width:100%;height:24px;margin:0;accent-color:#e9ae4a}
.llt-bar .f{grid-area:f;height:32px;border:1px solid #7fa09b;border-radius:3px;text-align:center;font-size:15px}
.llt-bar b,.llt-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.llt-bar b{grid-area:t;font-weight:500}.llt-bar span{grid-area:u;font-size:14px;color:#d5e3df}
.llt-mix{bottom:0;background:#f3f5f8;border-top:1px solid #c9ced6;padding:8px 10px calc(8px + env(safe-area-inset-bottom));display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}.llt-mix iframe{display:block;width:100%;height:70px;border:0}.llt-mix button{height:44px;padding:0 12px;border:1px solid #8a8a8a;border-radius:4px}
.llt-o.llt-fol{z-index:99992;top:0;bottom:0;background:#000a;display:flex;align-items:flex-end}.llt-fol>div{background:#fff;width:100%;max-height:100%;overflow:auto;padding:20px 18px calc(18px + env(safe-area-inset-bottom));border-radius:10px 10px 0 0}.llt-fol h2{margin:0;font-size:23px;font-weight:400;line-height:1.2}.llt-fol p{margin:4px 0 12px;color:#555;font-weight:400}
.llt-fol a,.llt-o.llt-fol button{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;margin-top:8px;border:1px solid #8a9b98;border-radius:3px;color:#1a1a1a;text-decoration:none}.llt-fol a.go{background:#e9ae4a;border-color:#e9ae4a}
.llt-o.llt-toast{z-index:99993;bottom:130px;margin:auto;width:max-content;max-width:90vw;background:#1a1a1a;color:#fff;padding:10px 18px;border-radius:3px;overflow-wrap:anywhere}
.llt-pic{top:0;bottom:0;background:#000d;display:grid;place-items:center;padding:12px}.llt-pic img{max-width:100%;max-height:100%}`;

  class LltEmbed extends HTMLElement {
    connectedCallback() {
      if (this.frame) return;
      this.style.display = 'block'; this.style.width = '100%';
      const live = /(^|\.)looseleaftransmissions\.com$/.test(location.hostname);
      const page = this.page = PAGES[this.getAttribute('page') || (live ? location.pathname.split('/')[1].toLowerCase() : '')];
      if (!page) {
        this.innerHTML = '<p style="margin:0;padding:24px;background:#f1f5f3;color:#1a1a1a;font:16px/1.5 sans-serif">This space fills in on the published page.</p>';
        return;
      }
      const flow = this.flow = innerWidth <= 760;                             // decided once, so turning the phone never reloads the player
      const f = this.frame = document.createElement('iframe');
      f.src = BASE + page[0] + (flow ? '&flow=1' : '') + good(location.hash); f.title = page[1]; f.allow = 'autoplay; encrypted-media; clipboard-write';
      f.style.cssText = 'display:block;width:100%;border:0;background:#fff;height:' + (flow ? innerHeight : 700) + 'px';
      if (flow) f.setAttribute('scrolling', 'no');
      this.replaceChildren(f);
      this.fit = () => {
        if (flow) {                                                            // use the whole width, whatever margins Wix gives this element
          this.style.marginLeft = '0'; this.style.width = '100%';
          const wide = document.documentElement.clientWidth, left = this.getBoundingClientRect().left;
          if (this.offsetWidth < wide - 1) { this.style.width = wide + 'px'; this.style.maxWidth = 'none'; this.style.marginLeft = -left + 'px'; }
          return this.pin();
        }
        const top = this.getBoundingClientRect().top + scrollY, room = Math.floor(innerHeight - top), full = room >= 420;
        const h = (full ? room : Math.max(420, innerHeight)) + 'px';
        if (this.frame.style.height !== h) this.frame.style.height = h;
        this.lock(full);
      };
      this.hear = e => {
        if (e.origin !== FROM || !e.data) return;
        const from = [...this.querySelectorAll('iframe')].find(x => x.contentWindow === e.source);   // Wix can redraw this element
        if (!from) return;
        this.frame = from;
        if (e.data.type === 'where') {
          const h = good('#' + e.data.hash);
          try { if (location.hash !== h) history.replaceState(history.state, '', location.pathname + location.search + h); } catch {}
        } else if (flow) this.draw(e.data);
      };
      this.hash = () => this.tell({ type: 'route', hash: good(location.hash) });
      addEventListener('resize', this.fit); addEventListener('message', this.hear); addEventListener('hashchange', this.hash);
      if (flow) {
        this.o = {}; this.pin = this.pin.bind(this); this.onscroll = () => { this.pin(); clearTimeout(this.later); let n = 0; const again = () => { this.pin(); if (++n < 22) this.later = setTimeout(again, 120); }; this.later = setTimeout(again, 120); };   // until the menu has finished fading or sliding
        addEventListener('scroll', this.onscroll, { passive: true }); addEventListener('transitionend', this.pin, true); addEventListener('animationend', this.pin, true);
        const l = this.o.font = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${page[2]}:wght@400;500;600&display=swap`;
        const s = this.o.css = document.createElement('style'); s.textContent = css(page[2], page[3]); document.head.append(l, s);
      }
      this.watch = new ResizeObserver(this.fit); this.watch.observe(document.body);
      this.fit();
    }
    disconnectedCallback() {
      if (!this.frame) return;
      removeEventListener('resize', this.fit); removeEventListener('message', this.hear); removeEventListener('hashchange', this.hash);
      if (this.flow) { clearTimeout(this.later); removeEventListener('scroll', this.onscroll); removeEventListener('transitionend', this.pin, true); removeEventListener('animationend', this.pin, true); Object.values(this.o).forEach(x => x.remove()); document.body.style.paddingBottom = ''; }
      this.watch.disconnect(); this.lock(false); this.frame = null;
    }
    tell(m) { this.frame.contentWindow.postMessage(m, FROM); }
    lock(on) {                                                                 // one scroll area: the episode page, not the Wix page around it
      if (on === !!this.still) return;
      if (on) {
        scrollTo(0, 0);
        this.still = document.createElement('style');
        this.still.textContent = 'html,body{overflow:hidden!important}';
        document.head.append(this.still);
      } else { this.still.remove(); this.still = null; }
    }

    // ---------- phones only ----------
    part(name, cls, html) {
      if (this.o[name]) return this.o[name];
      const d = this.o[name] = document.createElement('div'); d.className = 'llt-o ' + cls; d.innerHTML = html || ''; document.body.append(d);
      if (name === 'bar' || name === 'mix') document.body.style.paddingBottom = '110px';   // so the end of the page isn't covered
      return d;
    }
    seen(e) {                                                                  // more than half opaque, counting everything around it
      if (getComputedStyle(e).visibility === 'hidden') return false;
      let o = 1; for (let x = e; x && x !== document.documentElement; x = x.parentElement) o *= +getComputedStyle(x).opacity;
      return o > .5;
    }
    menu() {                                                                   // where the Wix menu really shows: it can slide or fade away while its box stays put
      const h = document.getElementById('SITE_HEADER') || document.querySelector('header'); if (!h) return null;
      const box = h.getBoundingClientRect(), x = [...h.querySelectorAll('nav,h1,h2,h3,button,a,img,svg')].find(e => e.offsetWidth !== 0 && e.getBoundingClientRect().height > 8 && this.seen(e));
      return { box, item: x || null, gap: x ? x.getBoundingClientRect().top - box.top : 0 };
    }
    under() {                                                                  // if the menu is showing at the top of the window, the tabs sit just below it
      const m = this.menu(); if (!m || !m.item) return 0;
      if (scrollY < 5) { this.gaps ??= new WeakMap(); this.gaps.set(m.item, m.gap); }
      if (scrollY <= m.box.height || m.box.top < -1 || m.box.top > 40) return 0;
      const was = this.gaps?.get(m.item), bottom = m.box.bottom + (was === undefined ? 0 : m.gap - was);
      return bottom > 8 && m.item.getBoundingClientRect().bottom > 4 ? Math.round(bottom) : 0;
    }
    pin() {
      const t = this.o.tabs; if (!t || !this.frame) return;
      const r = this.frame.getBoundingClientRect(), u = this.under();
      t.hidden = !(r.top + this.nav < u && r.bottom > u + 120); t.style.top = u + 'px';
    }
    draw(d) {
      if (d.type === 'size' && d.h > 0) {
        this.frame.style.height = Math.min(200000, d.h) + 'px'; this.nav = +d.nav || 0;
        const t = this.part('tabs', 'llt-tabs');
        const key = JSON.stringify(d.tabs);
        if (key !== this.key) {
          this.key = key;
          t.replaceChildren(...d.tabs.map(([k, label, on]) => { const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-pressed', !!on); b.onclick = () => this.tell({ type: 'do', a: 'tab', v: k }); return b; }));
          const q = document.createElement('button'); q.setAttribute('aria-label', 'Search'); q.onclick = () => this.tell({ type: 'do', a: 'find' });
          q.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>'; t.append(q);
        }
        this.pin();
      } else if (d.type === 'jump') {                                          // past: only when the visitor has scrolled beyond that point
        const nav = d.y > this.nav + 60 ? 47 : 0, y = Math.max(0, this.frame.getBoundingClientRect().top + scrollY + (+d.y || 0) - nav - this.under());
        if (!d.past || scrollY > y) scrollTo(0, y);
      } else if (d.type === 'toast') {
        const t = this.part('toast', 'llt-toast'); t.setAttribute('role', 'status'); t.textContent = d.t; t.hidden = false; clearTimeout(this.tt); this.tt = setTimeout(() => t.hidden = true, 4500);
      } else if (d.type === 'pic' && /^https:\/\//.test(d.src)) {
        const t = this.part('pic', 'llt-pic', '<img alt="Photo collage, enlarged"><button style="position:absolute;top:10px;right:10px;height:44px;padding:0 16px;background:#fff;border-radius:4px">Close</button>');
        t.firstChild.src = d.src; t.hidden = false; t.onclick = () => t.hidden = true; t.lastChild.focus({ preventScroll: true });
      } else if (d.type === 'mix' && /^https:\/\/player-widget\.mixcloud\.com\//.test(d.src)) {
        const t = this.part('mix', 'llt-mix', '<div></div><button>Close</button>'), f = document.createElement('iframe');
        f.allow = 'autoplay; encrypted-media; clipboard-write'; f.title = d.t; f.src = d.src; t.firstChild.replaceChildren(f); t.hidden = false;
        t.lastChild.onclick = () => { t.firstChild.replaceChildren(); t.hidden = true; this.tell({ type: 'do', a: 'closed' }); };
      } else if (d.type === 'follow') {
        const t = this.part('fol', 'llt-fol', '<div role="dialog" aria-modal="true"><h2></h2><p>Pick your app, then tap Follow there.</p><nav></nav><button>Copy the feed link for any other app</button><button>Close</button></div>'), [h, , n, c, x] = t.firstChild.children;
        const shut = () => { t.hidden = true; };
        h.textContent = 'Follow ' + d.name; t.firstChild.setAttribute('aria-label', h.textContent);
        n.replaceChildren(...d.links.filter(l => /^https:\/\//.test(l[1])).map(([label, u], i) => { const a = document.createElement('a'); a.textContent = label; a.href = u; a.target = '_blank'; a.rel = 'noopener'; if (i < 2) a.className = 'go'; a.onclick = shut; return a; }));
        const say = m => this.draw({ type: 'toast', t: m });
        c.onclick = () => { shut(); navigator.clipboard.writeText(d.feed).then(() => say('Copied. Paste it into your app\u2019s \u201cadd by URL\u201d box.'), () => say(d.feed)); };
        x.onclick = shut; t.onclick = e => { if (e.target === t) shut(); }; t.onkeydown = e => { if (e.key === 'Escape') shut(); };
        t.hidden = false; x.focus({ preventScroll: true });
      } else if (d.type === 'player') {
        const t = this.part('bar', 'llt-bar', `<input type="range" min="0" step="1" aria-label="Position in episode"><button class="m"></button><b></b><span></span><button class="n" aria-label="Next">${svg(ICON.next)}</button><button class="x" aria-label="Playback speed"></button><button class="f">Follow</button>`);
        const [sk, m, b, s, n, x, w] = t.children, go = (a, v) => this.tell({ type: 'do', a, v });
        if (!m.onclick) { t.setAttribute('role', 'region'); t.setAttribute('aria-label', 'Player'); m.onclick = () => go('toggle'); n.onclick = () => go('next'); x.onclick = () => go('speed'); w.onclick = () => go('follow'); sk.oninput = () => { this.held = Date.now(); }; sk.onchange = () => { this.held = 0; go('seek', +sk.value); }; }
        if (this.playing !== d.on) { this.playing = d.on; m.innerHTML = svg(d.on ? ICON.pause : ICON.play); m.setAttribute('aria-label', d.on ? 'Pause' : 'Play'); }
        b.textContent = d.t; s.textContent = d.s; n.disabled = !d.next; x.textContent = d.rate + '\u00d7'; sk.max = d.max; if (!(this.held > Date.now() - 3000)) sk.value = d.at;
      }
    }
  }
  if (!customElements.get('llt-embed')) customElements.define('llt-embed', LltEmbed);
})();
