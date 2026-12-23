/* Loose Leaf Transmissions: one Wix custom element (tag name: llt-embed).
   It looks at the page's address, loads the matching page from GitHub, fills the window under the menu,
   and keeps the address in step (#week-2026-12-21, #ep-206, ...) so any view can be linked. */
(() => {
  const FROM = 'https://tylerkline-mus.github.io', BASE = FROM + '/LooseLeafTransmissions/';
  const PAGES = {
    micromaker: ['micro-maker.html?v=3', 'micro/Maker episodes'],
    livingclassical: ['living-classical.html?v=3', 'Living Classical episodes']
  };
  const good = h => /^#[a-z0-9-]+$/i.test(h) ? h : '';
  class LltEmbed extends HTMLElement {
    connectedCallback() {
      if (this.frame) return;
      this.style.display = 'block'; this.style.width = '100%';
      const live = /(^|\.)looseleaftransmissions\.com$/.test(location.hostname);
      const page = PAGES[this.getAttribute('page') || (live ? location.pathname.split('/')[1].toLowerCase() : '')];
      if (!page) {
        this.innerHTML = '<p style="margin:0;padding:24px;background:#f1f5f3;color:#1a1a1a;font:16px/1.5 sans-serif">This space fills in on the published page.</p>';
        return;
      }
      const f = this.frame = document.createElement('iframe');
      f.src = BASE + page[0] + good(location.hash); f.title = page[1]; f.allow = 'autoplay; encrypted-media; clipboard-write';
      f.style.cssText = 'display:block;width:100%;border:0;background:#fff;height:700px';
      this.replaceChildren(f);
      this.fit = () => {
        if (innerWidth <= 760) {                                               // phones: use the whole width, whatever margins Wix gives this element
          this.style.marginLeft = '0'; this.style.width = '100%';
          const wide = document.documentElement.clientWidth, left = this.getBoundingClientRect().left;
          if (this.offsetWidth < wide - 1) { this.style.width = wide + 'px'; this.style.maxWidth = 'none'; this.style.marginLeft = -left + 'px'; }
        }
        const top = this.getBoundingClientRect().top + scrollY, room = Math.floor(innerHeight - top), full = room >= 420;
        const h = (full ? room : Math.max(420, innerHeight)) + 'px';
        if (this.frame.style.height !== h) this.frame.style.height = h;
        this.lock(full);
      };
      this.hear = e => {
        if (e.origin !== FROM || !e.data || e.data.type !== 'where') return;
        const live = [...this.querySelectorAll('iframe')].find(x => x.contentWindow === e.source);   // Wix can redraw this element
        if (!live) return;
        this.frame = live;
        const h = good('#' + e.data.hash);
        try { if (location.hash !== h) history.replaceState(history.state, '', location.pathname + location.search + h); } catch {}
      };
      this.hash = () => this.frame.contentWindow.postMessage({ type: 'route', hash: good(location.hash) }, FROM);
      addEventListener('resize', this.fit); addEventListener('message', this.hear); addEventListener('hashchange', this.hash);
      this.watch = new ResizeObserver(this.fit); this.watch.observe(document.body);
      this.fit();
    }
    disconnectedCallback() {
      if (!this.frame) return;
      removeEventListener('resize', this.fit); removeEventListener('message', this.hear); removeEventListener('hashchange', this.hash);
      this.watch.disconnect(); this.lock(false); this.frame = null;
    }
    lock(on) {                                                                 // one scroll area: the episode page, not the Wix page around it
      if (on === !!this.still) return;
      if (on) {
        scrollTo(0, 0);
        this.still = document.createElement('style');
        this.still.textContent = 'html,body{overflow:hidden!important}';
        document.head.append(this.still);
      } else { this.still.remove(); this.still = null; }
    }
  }
  if (!customElements.get('llt-embed')) customElements.define('llt-embed', LltEmbed);
})();
