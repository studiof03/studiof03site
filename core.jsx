/* STUDIO F03 website — core primitives + i18n (exported to window) */
const { useState, useEffect, useRef, useContext, createContext } = React;

/* ---------- language context ---------- */
const LangCtx = createContext({ lang: 'pt', t: {}, setLang: () => {} });
const useLang = () => useContext(LangCtx);

/* ---------- icon (Lucide) ---------- */
function Icon({ name, size = 20, stroke = 2, color, style, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const pascal = String(name).split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('');
    const def = window.lucide && (window.lucide.icons[pascal] || window.lucide.icons[name]);
    if (!ref.current || !def) return;
    const node = window.lucide.createElement(def);
    node.setAttribute('width', size);node.setAttribute('height', size);
    node.setAttribute('stroke-width', stroke);
    if (color) node.setAttribute('stroke', color);
    ref.current.innerHTML = '';ref.current.appendChild(node);
  });
  return <span ref={ref} className={className} style={{ display: 'inline-flex', lineHeight: 0, ...style }} />;
}

/* ---------- brand dot-field ---------- */
/* Pontos reativos: afastam-se do mouse e crescem. Cada ponto persegue a
   posição/tamanho-alvo com suavização a cada quadro (requestAnimationFrame),
   então o movimento é contínuo em vez de "pular" a cada evento do mouse.
   O laço de animação para sozinho quando tudo assenta. */
function reactiveDots(el, o) {
  const ctx = el.getContext('2d');
  const lerp = (a, b, t) => {
    const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
    const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
    return `rgb(${pa.map((c, i) => Math.round(c + (pb[i] - c) * t)).join(',')})`;
  };
  const fillFor = (fy) => fy < 0.5 ? lerp('#432985', '#4C4196', fy * 2) : lerp('#4C4196', '#B0234D', (fy - 0.5) * 2);
  const alpha = o.opacity != null ? +o.opacity : 1;
  // Decisão: os efeitos rodam mesmo com "reduzir movimento" ligado no sistema.
  const EASE = 0.14;      // quanto cada ponto anda em direção ao alvo por quadro
  const FOLLOW = 0.35;    // suavização da posição do mouse
  let w = 0,h = 0,rows = [],cell = 0,influence = 160,push = 26;
  const mouse = { x: -1e5, y: -1e5, tx: -1e5, ty: -1e5, active: false, k: 0, tk: 0 };
  let raf = 0;

  function build() {
    w = el.clientWidth;h = el.clientHeight;
    if (!w || !h) return false;
    const dpr = window.devicePixelRatio || 1;
    el.width = w * dpr;el.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = +o.cols || 14;
    cell = w / cols;
    const nr = Math.ceil(h / cell);
    const cx = o.center === 'right' ? cols : o.center === 'mid' ? cols / 2 : 0;
    const cy = nr / 2;
    const maxD = Math.hypot(Math.max(cx, cols - cx), nr);
    const minR = o.min != null ? +o.min : 0.08,maxR = o.max != null ? +o.max : 0.46;
    rows = [];
    for (let r = 0; r < nr; r++) {
      const fill = fillFor(r / (nr - 1 || 1));
      const dots = [];
      for (let c = 0; c < cols; c++) {
        const d = Math.hypot(c - cx, r - cy) / maxD;
        const wave = 0.5 + 0.5 * Math.sin(d * Math.PI * 3.2 - 0.6);
        const rad = (minR + (maxR - minR) * wave) * cell;
        dots.push({ bx: c * cell + cell / 2, by: r * cell + cell / 2, br: rad, ox: 0, oy: 0, rx: 0 });
      }
      rows.push({ fill, dots });
    }
    influence = Math.max(150, cell * 2.8);
    push = cell * 1.05;
    return true;
  }

  // calcula o alvo de cada ponto, aproxima suavemente e desenha; devolve se ainda há movimento
  function step() {
    if (!w || !h) return false;
    mouse.x += (mouse.tx - mouse.x) * FOLLOW;
    mouse.y += (mouse.ty - mouse.y) * FOLLOW;
    mouse.k += (mouse.tk - mouse.k) * EASE;  // intensidade: entra/sai suave quando o mouse chega/sai
    let moving = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.3 || Math.abs(mouse.tk - mouse.k) > 0.002;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = alpha;
    for (const row of rows) {
      ctx.fillStyle = row.fill;
      ctx.beginPath();
      for (const dt of row.dots) {
        let gx = 0,gy = 0,gr = 0;
        if (mouse.k > 0.001) {
          const dx = dt.bx - mouse.x,dy = dt.by - mouse.y,dist = Math.hypot(dx, dy);
          if (dist < influence) {
            const f = 1 - dist / influence,ff = f * f * mouse.k,inv = dist > 0.01 ? 1 / dist : 0;
            gx = dx * inv * push * ff;gy = dy * inv * push * ff;gr = dt.br * 0.9 * ff;
          }
        }
        dt.ox += (gx - dt.ox) * EASE;dt.oy += (gy - dt.oy) * EASE;dt.rx += (gr - dt.rx) * EASE;
        if (!moving && Math.abs(gx - dt.ox) + Math.abs(gy - dt.oy) + Math.abs(gr - dt.rx) > 0.05) moving = true;
        const x = dt.bx + dt.ox,y = dt.by + dt.oy,r = Math.max(0.5, dt.br + dt.rx);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    return moving;
  }
  const loop = () => {raf = step() ? requestAnimationFrame(loop) : 0;};
  const kick = () => {if (!raf) raf = requestAnimationFrame(loop);};

  const host = el.parentElement || el;
  const onMove = (e) => {
    const rect = el.getBoundingClientRect();
    const sx = rect.width ? el.clientWidth / rect.width : 1;
    const sy = rect.height ? el.clientHeight / rect.height : 1;
    mouse.tx = (e.clientX - rect.left) * sx;mouse.ty = (e.clientY - rect.top) * sy;
    if (!mouse.active) {mouse.x = mouse.tx;mouse.y = mouse.ty;mouse.active = true;}
    mouse.tk = 1;
    kick();
  };
  const onLeave = () => {mouse.tk = 0;mouse.active = false;kick();};
  const tryBuild = () => {if (build()) {step();kick();}};
  tryBuild();
  const t1 = setTimeout(tryBuild, 80),t2 = setTimeout(tryBuild, 360);
  let rt;const onResize = () => {clearTimeout(rt);rt = setTimeout(tryBuild, 120);};
  window.addEventListener('resize', onResize);
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerleave', onLeave);
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(t1);clearTimeout(t2);clearTimeout(rt);
    window.removeEventListener('resize', onResize);
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerleave', onLeave);
  };
}

function DotField({ cols = 14, color = 'brand', center = 'left', min = 0.08, max = 0.46, opacity = 1, interactive = false, reactive = false, className, style }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.F03Dots) return;
    if (reactive) {
      return reactiveDots(el, { cols, color, center, min, max, opacity });
    }
    el.dataset.cols = cols;el.dataset.color = color;el.dataset.center = center;
    el.dataset.min = min;el.dataset.max = max;el.dataset.opacity = opacity;
    el.setAttribute('data-f03-dots', '');
    const draw = () => window.F03Dots.draw(el);
    draw();
    const tm = setTimeout(draw, 60);
    return () => clearTimeout(tm);
  }, [cols, color, center, min, max, opacity, interactive, reactive]);
  return <canvas ref={ref} className={className} style={style} />;
}

/* ---------- user-fillable image (image-slot web component) ---------- */
function Slot({ id, placeholder, shape = 'rect', radius, fit = 'cover', src, style, className }) {
  const props = { id, shape, fit, class: className, style };
  if (radius != null) props.radius = String(radius);
  if (placeholder) props.placeholder = placeholder;
  if (src) props.src = src;
  return React.createElement('image-slot', props);
}

const ASSET = 'assets/';

/* ---------- button ---------- */
function Button({ variant = 'brand', size, children, icon, onClick, href, type, disabled }) {
  const cls = `f03-btn f03-btn--${variant}${size ? ' f03-btn--' + size : ''}`;
  const inner = <>{children}{icon && <Icon name={icon} size={16} stroke={2.4} />}</>;
  return href ?
  <a className={cls} href={href} onClick={onClick} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{inner}</a> :
  <button className={cls} onClick={onClick} type={type || 'button'} disabled={disabled} style={disabled ? { opacity: .6, pointerEvents: 'none' } : undefined}>{inner}</button>;
}

/* ---------- language toggle ---------- */
function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="lang">
      <button className={lang === 'pt' ? 'on' : ''} onClick={() => setLang('pt')}>PT</button>
      <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
    </div>);

}

/* ---------- páginas ----------
   Cada página (/, /projetos/, /tour-360/, /servicos/, /studio/, /contato/) é um
   index.html próprio que define window.F03_PAGE. Os arquivos das subpáginas são
   gerados por scripts/gerar-paginas.mjs a partir do index.html da raiz. */
const PAGE = window.F03_PAGE || 'home';
const PAGE_URL = {
  top: '/', work: '/projetos/', tour: '/tour-360/', services: '/servicos/',
  process: '/servicos/#process', about: '/studio/', contact: '/contato/',
};
const PAGE_OF = { work: 'projetos', tour: 'tour', services: 'servicos', about: 'studio', contact: 'contato' };

/* Rola até a seção se ela existir nesta página; senão, abre a página dela. */
function goTo(id) {
  if (id === 'contact') track('quote_click', { from_page: PAGE });
  if (id === 'top' && PAGE === 'home') return window.scrollTo({ top: 0, behavior: 'smooth' });
  const el = id !== 'top' && document.getElementById(id);
  if (el) return window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  window.location.href = PAGE_URL[id] || '/';
}

/* lê/escreve um parâmetro da URL sem recarregar (para links compartilháveis) */
function getParam(k) { try { return new URLSearchParams(window.location.search).get(k); } catch (e) { return null; } }
function setParam(k, v) {
  try {
    const u = new URL(window.location.href);
    if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
    window.history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (e) {}
}
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- Google Analytics: eventos ----------
   Envia um evento ao GA4 (se o gtag estiver carregado). Eventos usados:
   generate_lead (formulário enviado), quote_click (botões de orçamento),
   contact_click (e-mail / Instagram), view_project (imagem do portfólio aberta),
   tour_view (tour 360° escolhido). */
function track(name, params) {
  try {if (typeof window.gtag === 'function') window.gtag('event', name, params || {});} catch (e) {}
}

/* ---------- aviso de cookies ---------- */
const COOKIE_TXT = {
  pt: { msg: 'Usamos cookies do Google Analytics para entender como o site é usado e melhorá-lo.', ok: 'Aceitar', no: 'Recusar' },
  en: { msg: 'We use Google Analytics cookies to understand how the site is used and improve it.', ok: 'Accept', no: 'Decline' },
};
function CookieBanner() {
  const { lang } = useLang();
  const [show, setShow] = useState(() => {
    try {return !localStorage.getItem('f03_consent');} catch (e) {return false;}
  });
  if (!show) return null;
  const tx = COOKIE_TXT[lang] || COOKIE_TXT.pt;
  const choose = (granted) => {
    try {localStorage.setItem('f03_consent', granted ? 'granted' : 'denied');} catch (e) {}
    if (granted && typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: 'granted' });
    setShow(false);
  };
  return (
    <div className="cookies" role="dialog" aria-live="polite" aria-label="Cookies">
      <p>{tx.msg}</p>
      <div className="cookies__btns">
        <button className="cookies__no" onClick={() => choose(false)}>{tx.no}</button>
        <button className="cookies__ok" onClick={() => choose(true)}>{tx.ok}</button>
      </div>
    </div>);

}

/* ---------- nav ---------- */
function NavLink({ id, className, children, onClick }) {
  const on = PAGE_OF[id] && PAGE_OF[id] === PAGE;
  return <a className={`${className}${on ? ' ' + className + '--on' : ''}`} href={PAGE_URL[id]} onClick={onClick} aria-current={on ? 'page' : undefined}>{children}</a>;
}

function Nav({ solid }) {
  const { t } = useLang();
  const n = t.nav;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {document.body.style.overflow = '';};
  }, [open]);
  const onLight = solid && !open;
  const items = [['work', n.work], ['tour', n.tour], ['services', n.services], ['about', n.studio], ['contact', n.contact]];
  return (
    <nav className={`nav${solid ? ' nav--solid' : ''}${open ? ' nav--open' : ''}`}>
      <div className="wrap nav__inner">
        <a href="/" aria-label="STUDIO F03 — início" style={{ lineHeight: 0 }}>
          <img className="nav__logo"
          src={ASSET + (onLight ? 'logo-symbol-color.png' : 'logo-symbol-white.png')}
          alt="STUDIO F03" />
        </a>
        <div className="nav__links">
          {items.map(([id, label]) => <NavLink key={id} id={id} className="nav__link">{label}</NavLink>)}
          <LangToggle />
          <Button variant="brand" size="sm" icon="arrow-right" onClick={() => goTo('contact')}>{n.quote}</Button>
        </div>
        <div className="nav__mobileCtrls">
          <LangToggle />
          <button className="nav__burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <Icon name={open ? 'x' : 'menu'} size={26} color={onLight ? 'var(--fg1)' : '#fff'} />
          </button>
        </div>
      </div>
      <div className="nav__sheet" onClick={() => setOpen(false)}>
        <div className="nav__sheetInner" onClick={(e) => e.stopPropagation()}>
          {items.map(([id, label]) => <NavLink key={id} id={id} className="nav__sheetLink" onClick={() => setOpen(false)}>{label}</NavLink>)}
          <div className="nav__sheetCta on-dark"><Button variant="brand" size="lg" icon="arrow-right" onClick={() => {setOpen(false);goTo('contact');}}>{n.quote}</Button></div>
        </div>
      </div>
    </nav>);

}

/* ---------- footer ---------- */
function Footer() {
  const { t } = useLang();
  const f = t.footer;
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__top">
          <div style={{ maxWidth: 340 }}>
            <img className="footer__logo" src={ASSET + 'logo-full-white.png'} alt="STUDIO F03" />
            <p className="footer__intro">{f.intro}</p>
          </div>
          <div className="footer__col">
            <h5>{t.nav.services}</h5>
            <a href={PAGE_URL.services}>{t.services.items[0].title}</a>
            <a href={PAGE_URL.services}>{t.services.items[1].title}</a>
            <a href={PAGE_URL.tour}>{t.services.items[2].title}</a>
          </div>
          <div className="footer__col">
            <h5>{f.studio}</h5>
            <a href={PAGE_URL.work}>{t.nav.work}</a>
            <a href={PAGE_URL.process}>{t.nav.process}</a>
            <a href={PAGE_URL.about}>{t.nav.studio}</a>
          </div>
          <div className="footer__col">
            <h5>{t.nav.contact}</h5>
            <a href="mailto:contato@studiof03.com">contato@studiof03.com</a>
            <a href={PAGE_URL.contact}>{t.nav.quote}</a>
            <a href="https://instagram.com/studio_f03" target="_blank" rel="noreferrer">@studio_f03</a>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© 2026 STUDIO F03 — {f.rights}</span>
          <span>{f.tagline}</span>
        </div>
      </div>
    </footer>);

}

/* ---------- títulos animados (efeito "decodificar") ----------
   Ao entrar na tela, cada letra passa por caracteres aleatórios (na cor da
   marca) até assentar na letra certa, da esquerda para a direita.
   A letra verdadeira fica sempre no lugar (transparente) para a linha não
   "pular" enquanto os caracteres trocam. Leitores de tela recebem o texto inteiro. */
// já nasce escondido (sem piscar o texto antes da animação). Decisão: anima mesmo com
// "reduzir movimento" ligado no sistema (o efeito só troca caracteres, não desloca nada).
const SPLIT_ANIM = 'IntersectionObserver' in window;
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>';
function Split({ text, delay = 0, step, by }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chars = [...el.querySelectorAll('.sc')];
    const finish = () => chars.forEach((c) => {c.classList.remove('sc--wait', 'sc--run');c.removeAttribute('data-r');});
    if (!SPLIT_ANIM) {finish();return;}
    chars.forEach((c) => {c.classList.add('sc--wait');c.classList.remove('sc--run');});
    const st = step != null ? step : by === 'char' ? 38 : 30; // ms entre o assentamento de uma letra e a próxima
    const plan = chars.map((c, i) => ({
      start: delay + i * 12,                                  // quando começa a embaralhar
      end: delay + 260 + i * st + Math.random() * 220,        // quando assenta na letra certa
      next: 0,
    }));
    let raf = 0, t0 = 0, done = false;
    const rnd = () => SCRAMBLE_CHARS[Math.random() * SCRAMBLE_CHARS.length | 0];
    const frame = (now) => {
      if (!t0) t0 = now;
      const t = now - t0;
      let left = 0;
      for (let i = 0; i < chars.length; i++) {
        const c = chars[i], p = plan[i];
        if (t >= p.end) {
          if (c.classList.contains('sc--run') || c.classList.contains('sc--wait')) {c.classList.remove('sc--run', 'sc--wait');c.removeAttribute('data-r');}
          continue;
        }
        left++;
        if (t >= p.start) {
          if (c.classList.contains('sc--wait')) {c.classList.remove('sc--wait');c.classList.add('sc--run');}
          if (t >= p.next) {c.setAttribute('data-r', rnd());p.next = t + 45 + Math.random() * 40;}
        }
      }
      if (left) raf = requestAnimationFrame(frame);else done = true;
    };
    const go = () => {if (!raf && !done) raf = requestAnimationFrame(frame);};
    const io = new IntersectionObserver(([e]) => {if (e.isIntersecting) {go();io.disconnect();}}, { threshold: 0.3 });
    io.observe(el);
    return () => {cancelAnimationFrame(raf);io.disconnect();finish();};
  }, [text]);
  const words = String(text).split(' ');
  return (
    <span ref={ref} className="split">
      <span className="sr-only">{text}</span>
      {words.map((w, wi) =>
      <React.Fragment key={wi}>
          <span className="split__w" aria-hidden="true">
            {[...w].map((c, ci) => <span key={ci} className={SPLIT_ANIM ? "sc sc--wait" : "sc"}>{c}</span>)}
          </span>
          {wi < words.length - 1 ? ' ' : null}
        </React.Fragment>
      )}
    </span>);

}

/* ---------- números que contam ----------
   "+500" conta de 0 até 500 quando aparece na tela, desacelerando no fim.
   O valor final fica reservado (invisível) para o layout não mexer enquanto conta. */
function CountUp({ value, delay = 0, duration = 1700 }) {
  const ref = useRef(null);
  const m = String(value).match(/^(\D*)(\d+)(.*)$/);
  useEffect(() => {
    const el = ref.current;
    if (!el || !m) return;
    const out = el.querySelector('.count__live');
    const target = +m[2];
    out.textContent = m[1] + '0' + m[3];
    let raf = 0, t0 = 0, timer = 0;
    const ease = (x) => x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
    const frame = (now) => {
      if (!t0) t0 = now;
      const x = Math.min(1, (now - t0) / duration);
      out.textContent = m[1] + Math.round(target * ease(x)) + m[3];
      if (x < 1) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {io.disconnect();timer = setTimeout(() => {raf = requestAnimationFrame(frame);}, delay);}
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {io.disconnect();clearTimeout(timer);cancelAnimationFrame(raf);out.textContent = value;};
  }, [value]);
  if (!m) return value;
  return (
    <span ref={ref} className="count">
      <span className="count__ghost" aria-hidden="true">{value}</span>
      <span className="count__live" aria-hidden="true">{m[1] + 0 + m[3]}</span>
      <span className="sr-only">{value}</span>
    </span>);

}

/* ---------- cursor da marca ----------
   Ponto central (segue o mouse exatamente) + círculo fino (segue com atraso).
   Só em computador com mouse; no celular/tablet o sistema continua normal.
   Some sobre campos de texto e dentro dos tours 360° (iframes). */
function Cursor() {
  const { t } = useLang();
  const dotRef = useRef(null), ringRef = useRef(null);
  const [enabled] = useState(() => !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches));
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    const dot = dotRef.current, ring = ringRef.current;
    root.classList.add('has-cursor');
    const k = 0.2;
    let x = -100, y = -100, rx = -100, ry = -100, raf = 0, state = '';
    const tick = () => {
      rx += (x - rx) * k;ry += (y - ry) * k;
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    const setState = (s) => {if (s !== state) {root.dataset.cursor = s;state = s;}};
    const onMove = (e) => {
      x = e.clientX;y = e.clientY;
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (!root.classList.contains('cur-show')) {rx = x;ry = y;root.classList.add('cur-show');}
      if (!raf) raf = requestAnimationFrame(tick);
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      if (el.closest('input, textarea, select, iframe')) setState('hide');else
      if (el.closest('.feed__item')) setState('view');else
      if (el.closest('a, button, [role="button"], label, summary')) setState('link');else
      setState('');
      root.classList.toggle('cur-dark', !!el.closest('.hero, .tour, .cta, .footer, .lb, .nav__sheet, .about__media, .nav:not(.nav--solid)'));
    };
    const onLeave = () => root.classList.remove('cur-show');
    const onDown = () => root.classList.add('cur-down');
    const onUp = () => root.classList.remove('cur-down');
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove('has-cursor', 'cur-show', 'cur-dark', 'cur-down');
      delete root.dataset.cursor;
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [enabled]);
  if (!enabled) return null;
  return (
    <>
      <div className="cur cur-ring" ref={ringRef} aria-hidden="true"><span className="cur-ring__c"><span className="cur-ring__lbl">{t.work.view}</span></span></div>
      <div className="cur cur-dot" ref={dotRef} aria-hidden="true"><span className="cur-dot__c" /></div>
    </>);

}

/* ---------- scroll reveal ---------- */
function useReveal(dep) {
  useEffect(() => {
    document.body.classList.add('js-ready');
    const els = [...document.querySelectorAll('.reveal:not(.in)')];
    if (!('IntersectionObserver' in window)) {els.forEach((e) => e.classList.add('in'));return;}
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {if (e.isIntersecting) {e.target.classList.add('in');io.unobserve(e.target);}});
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach((el) => io.observe(el));
    // Elementos que entram depois (ex.: imagens que voltam ao trocar a categoria
    // do portfólio) também precisam ser observados; senão ficam invisíveis.
    const mo = new MutationObserver((muts) => {
      muts.forEach((m) => m.addedNodes.forEach((n) => {
        if (!(n instanceof Element)) return;
        const found = n.matches('.reveal:not(.in)') ? [n] : [];
        n.querySelectorAll && found.push(...n.querySelectorAll('.reveal:not(.in)'));
        found.forEach((el) => io.observe(el));
      }));
    });
    mo.observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
    const safety = setTimeout(() => els.forEach((e) => e.classList.add('in')), 2600);
    return () => {io.disconnect();mo.disconnect();clearTimeout(safety);};
  }, [dep]);
}

Object.assign(window, { LangCtx, useLang, Icon, DotField, Slot, Button, LangToggle, Nav, Footer, useReveal, ASSET, PAGE, PAGE_URL, goTo, getParam, setParam, slug, Split, Cursor, CountUp, track, CookieBanner });