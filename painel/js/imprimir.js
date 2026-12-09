// Painel APS · impressão das páginas de acompanhamento que não têm emissão própria. Carregado por sessao.js.
// Põe o botão "Imprimir" no canto da tela e, na impressão, tira o que é da navegação (cabeçalho, menus, rodapé de links),
// acrescenta uma linha de identificação (página, aba aberta, data e quem imprimiu) e mantém as cores.
// As páginas com emissão própria (Relatórios, Produção e notas, Quem fecha o ciclo, Apresentação e Visão geral) ficam de fora.
(function () {
  const PAGINAS = [
    '/notas',
    '/indicadores',
    '/estadual',
    '/municipal',
    '/filas',
    '/composicao',
    '/pendencias',
    '/monitoramento',
    '/historico',
    '/coleta',
  ];
  const aqui = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (!PAGINAS.includes(aqui) || document.getElementById('imp-aps')) return;
  if (document.documentElement.hasAttribute('data-incorporado') || window.parent !== window) return;

  const st = document.createElement('style');
  st.textContent =
    '#imp-aps{position:fixed;right:20px;bottom:20px;z-index:60;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;' +
    'border:2px solid #1F3C72;border-radius:99px;background:#1F3C72;color:#fff;font:700 14px Montserrat,system-ui,sans-serif;cursor:pointer;' +
    'box-shadow:0 4px 14px rgba(20,33,43,.25)}#imp-aps:hover{background:#16305e}#imp-aps:focus-visible{outline:3px solid #00A7E7;outline-offset:3px}' +
    '#imp-aps svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '@media (max-width:899px){#imp-aps{bottom:84px;right:14px}}' +
    '#imp-cab{display:none}' +
    '@media print{' +
    '@page{margin:11mm 10mm 13mm}' +
    '*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}' +
    'html,body{background:#fff!important}' +
    // As telas são desenhadas para monitor: reduzidas, cabem na largura da folha sem cortar colunas; o que rola na tela aparece inteiro.
    'body{zoom:.72}[style*="overflow"]{overflow:visible!important}table{max-width:100%}' +
    // Sai a barra do Painel (cabeçalho comum ou #barra-painel), a barra de segundo nível, as abas e os links do rodapé.
    '#imp-aps,#rodape-aps,.barra-inferior,.mais-fundo,body>header,#barra-painel,div:has(>.cab-movel),#sub-painel,.sub-aps,header nav{display:none!important}' +
    'header{position:static!important;box-shadow:none!important}' +
    '[style*="sticky"]{position:static!important}' +
    '#imp-cab{display:flex!important;justify-content:space-between;gap:16px;align-items:baseline;border-bottom:2px solid #00A7E7;padding:0 0 6px;margin:0 0 10px;' +
    'font:600 11px Montserrat,system-ui,sans-serif;color:#1B2340}#imp-cab b{font-weight:800;font-size:13px;color:#1F3C72}' +
    // Só linhas de tabela e figuras ficam inteiras: blocos grandes (seções) precisam poder quebrar, senão sobra página em branco.
    'tr,figure{break-inside:avoid}h1,h2,h3{break-after:avoid}' +
    'a[href]{text-decoration:none!important}' +
    '}';
  document.head.appendChild(st);

  const cab = document.createElement('div');
  cab.id = 'imp-cab';
  document.body.insertBefore(cab, document.body.firstChild);
  const b = document.createElement('button');
  b.id = 'imp-aps';
  b.type = 'button';
  b.title = 'Imprimir ou salvar em PDF esta página, como está na tela';
  b.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/></svg>Imprimir';
  b.addEventListener('click', () => window.print());
  document.body.appendChild(b);

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let temaAntes = null;
  window.addEventListener('beforeprint', () => {
    let quem = '';
    try {
      quem = (JSON.parse(sessionStorage.getItem('painelaps:usuario') || '{}') || {}).nome || '';
    } catch (e) {}
    // Aba aberta, nas páginas que têm abas no cabeçalho (Dashboard, Filas e faltas); as abas em si não são impressas.
    const aba = [
      ...document.querySelectorAll(
        'header nav:not(.menu-aps) [aria-pressed="true"], header nav:not(.menu-aps) [aria-current="page"], header nav:not(.menu-aps) [aria-selected="true"]',
      ),
    ]
      .map((x) => x.textContent.trim())
      .filter((t) => t && t.length < 60)[0];
    const titulo = document.title.replace(/\s*·\s*Painel APS\s*$/, '').replace(/^Painel APS\s*·\s*/, '');
    cab.innerHTML =
      '<span><b>Painel APS · Secretaria de Saúde de Cajamar</b> · ' +
      esc(titulo) +
      (aba ? ' · ' + esc(aba) : '') +
      '</span><span>Impresso em ' +
      new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) +
      (quem ? ' por ' + esc(quem) : '') +
      ' · sem dados de pacientes</span>';
    // Tema escuro gasta tinta: a impressão sai no tema claro e a tela volta ao que era.
    const h = document.documentElement;
    if (h.getAttribute('data-tema') === 'escuro') {
      temaAntes = 'escuro';
      h.setAttribute('data-tema', 'claro');
    }
  });
  window.addEventListener('afterprint', () => {
    if (temaAntes) document.documentElement.setAttribute('data-tema', temaAntes);
    temaAntes = null;
  });
})();
