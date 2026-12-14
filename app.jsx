/* STUDIO F03 website — app shell + language provider + páginas */
const { useState: useState2, useEffect: useEffect2 } = React;

function App() {
  const [lang, setLangRaw] = useState2(() => {
    try { return localStorage.getItem('f03_lang') || 'pt'; } catch (e) { return 'pt'; }
  });
  const setLang = (l) => { setLangRaw(l); try { localStorage.setItem('f03_lang', l); } catch (e) {} };
  const t = DICT[lang];
  const home = PAGE === 'home';

  // Na home a barra fica transparente sobre o hero; nas outras páginas, sempre sólida.
  const [solid, setSolid] = useState2(!home);

  useReveal(lang); // re-arm reveals when language (and thus DOM) changes

  useEffect2(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  }, [lang]);

  useEffect2(() => {
    document.body.classList.add(home ? 'page-home' : 'page-sub');
    if (!home) return;
    const onScroll = () => setSolid(window.scrollY > window.innerHeight * 0.72);
    window.addEventListener('scroll', onScroll); onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Cliques em e-mail e Instagram viram evento no Analytics.
  useEffect2(() => {
    const onClick = (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      const h = a.getAttribute('href');
      if (h.startsWith('mailto:')) track('contact_click', { method: 'email', from_page: PAGE });
      else if (h.includes('instagram.com')) track('contact_click', { method: 'instagram', from_page: PAGE });
      else if (h.includes('wa.me') || h.includes('whatsapp')) track('contact_click', { method: 'whatsapp', from_page: PAGE });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // Links com âncora (ex.: /servicos/#process) — rola até a seção depois de montar.
  useEffect2(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const tm = setTimeout(() => {
      const el = document.getElementById(id);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70 });
    }, 150);
    return () => clearTimeout(tm);
  }, []);

  let body;
  switch (PAGE) {
    case 'projetos':
      body = <><Work /><CTA onNav={goTo} /></>;
      break;
    case 'tour':
      body = <><Tour /><CTA onNav={goTo} /></>;
      break;
    case 'servicos':
      body = <><Services /><Process /><CTA onNav={goTo} /></>;
      break;
    case 'studio':
      body = <><About /><ClientStrip /><CTA onNav={goTo} /></>;
      break;
    case 'contato':
      body = <Contact />;
      break;
    default:
      body = <>
        <Hero onNav={goTo} />
        <ClientStrip />
        <Work />
        <Services />
        <Process />
        <About />
        <Tour />
        <CTA onNav={goTo} />
        <Contact />
      </>;
  }

  return (
    <LangCtx.Provider value={{ lang, t, setLang }}>
      <Nav solid={solid} />
      <main>{body}</main>
      <Footer />
      <Cursor />
      <CookieBanner />
    </LangCtx.Provider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
