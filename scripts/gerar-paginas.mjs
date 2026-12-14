// Gera as subpáginas do site (/projetos/, /tour-360/, /servicos/, /studio/, /contato/)
// a partir do index.html da raiz. Todas usam os mesmos arquivos .jsx e .css;
// muda só o título, a descrição, a imagem de compartilhamento e window.F03_PAGE.
//
// Rode a cada publicação (atualiza também a versão dos arquivos no index.html da raiz):
//   node scripts/gerar-paginas.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.studiof03.com';

const PAGES = [
  {
    page: 'projetos', path: 'projetos',
    title: 'Projetos — STUDIO F03 | Imagens 3D de fachadas, interiores e áreas comuns',
    desc: 'Portfólio do STUDIO F03: imagens 3D de fachadas, interiores decorados, áreas comuns e plantas humanizadas para lançamentos imobiliários.',
    og: 'assets/og/projetos.jpg',
  },
  {
    page: 'tour', path: 'tour-360',
    title: 'Tour 360° — STUDIO F03 | Visite o empreendimento antes da entrega',
    desc: 'Tours virtuais 360° do STUDIO F03: o comprador percorre cada ambiente direto do navegador, no anúncio ou no stand de vendas.',
    og: 'assets/og/tour.jpg',
  },
  {
    page: 'servicos', path: 'servicos',
    title: 'Serviços — STUDIO F03 | Imagens 3D, animações e tours 360°',
    desc: 'Imagens 3D, animações imobiliárias e tours 360° para construtoras e incorporadoras, com um processo claro do briefing à entrega.',
    og: 'assets/og/servicos.jpg',
  },
  {
    page: 'studio', path: 'studio',
    title: 'O Studio — STUDIO F03 | Archviz para o mercado imobiliário',
    desc: 'Conheça o STUDIO F03, studio de visualização arquitetônica que ajuda incorporadoras e construtoras a vender antes da obra começar.',
    og: 'assets/og/studio.jpg',
  },
  {
    page: 'contato', path: 'contato',
    title: 'Contato — STUDIO F03 | Solicite um orçamento',
    desc: 'Conte sobre o seu empreendimento e receba um orçamento e um prazo de entrega em até 1 dia útil.',
    og: 'assets/og/home.jpg',
  },
];

// Versão dos arquivos: o GitHub Pages deixa o navegador guardar css/js por 10 min.
// Um ?v= novo a cada publicação força o visitante a baixar a versão nova junto com a página.
const VERSION = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
const ASSET_RE = /((?:href|src)=")((?:colors_and_type|components|site)\.css|assets\/f03-dots\.js|image-slot\.js|(?:core|content|sections|app)\.jsx)(?:\?v=[0-9]+)?(")/g;
const versioned = readFileSync(join(root, 'index.html'), 'utf8').replace(ASSET_RE, `$1$2?v=${VERSION}$3`);
writeFileSync(join(root, 'index.html'), versioned);
console.log('ok  / (versão ' + VERSION + ')');
const template = versioned;

// troca o conteúdo de uma tag/atributo e falha se não encontrar (evita gerar página errada)
function swap(html, re, value) {
  if (!re.test(html)) throw new Error('Não encontrei no index.html: ' + re);
  return html.replace(re, (_, a, _old, b) => a + value + b);
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const p of PAGES) {
  const url = `${SITE}/${p.path}/`;
  const img = `${SITE}/${p.og}`;
  let h = template;
  h = swap(h, /(<title>)([^<]*)(<\/title>)/, esc(p.title));
  h = swap(h, /(<meta name="description" content=")([^"]*)(")/, esc(p.desc));
  h = swap(h, /(<link rel="canonical" href=")([^"]*)(")/, url);
  h = swap(h, /(<meta property="og:url" content=")([^"]*)(")/, url);
  h = swap(h, /(<meta property="og:title" content=")([^"]*)(")/, esc(p.title));
  h = swap(h, /(<meta property="og:description" content=")([^"]*)(")/, esc(p.desc));
  h = swap(h, /(<meta property="og:image" content=")([^"]*)(")/, img);
  h = swap(h, /(<meta name="twitter:title" content=")([^"]*)(")/, esc(p.title));
  h = swap(h, /(<meta name="twitter:description" content=")([^"]*)(")/, esc(p.desc));
  h = swap(h, /(<meta name="twitter:image" content=")([^"]*)(")/, img);
  h = swap(h, /(window\.F03_PAGE = ")([^"]*)(")/, p.page);
  h = h.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- ARQUIVO GERADO por scripts/gerar-paginas.mjs — edite o index.html da raiz e rode o script de novo. -->');
  mkdirSync(join(root, p.path), { recursive: true });
  writeFileSync(join(root, p.path, 'index.html'), h);
  console.log('ok  /' + p.path + '/');
}

// sitemap com todas as páginas
const today = new Date().toISOString().slice(0, 10);
const urls = [{ loc: SITE + '/', pr: '1.0' }, ...PAGES.map((p) => ({ loc: `${SITE}/${p.path}/`, pr: '0.8' }))];
writeFileSync(join(root, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${u.pr}</priority>\n  </url>`).join('\n') +
  '\n</urlset>\n');
console.log('ok  sitemap.xml');
