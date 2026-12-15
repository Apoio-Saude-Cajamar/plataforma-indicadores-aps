// Painel APS · relatório em .zip: um PDF para cada página do documento (profissional, equipe, unidade...).
// Tudo é feito no navegador de quem emite: nada do relatório sai para outro servidor. Cada página do documento é
// desenhada como imagem e paginada em A4, por isso o texto do PDF não é selecionável.
// Serve às telas que montam o documento em #doc com uma <section class="pag"> por item (Relatórios e Produção e notas).
(function () {
  const doc = document.getElementById('doc'),
    imprimir = document.getElementById('imprimir');
  if (!doc || !imprimir || document.getElementById('zip')) return;
  const VENDOR = ['/js/vendor/html2canvas.min.js', '/js/vendor/jspdf.umd.min.js', '/js/vendor/jszip.min.js'];
  const MM = { ml: 12, mr: 12, mt: 16, mb: 16 }; // margens da folha, em mm
  const A4 = { retrato: [210, 297], paisagem: [297, 210] };

  const b = document.createElement('button');
  b.id = 'zip';
  b.type = 'button';
  b.className = 'btn sec';
  b.textContent = 'Baixar .zip (PDFs separados)';
  b.title = 'Um PDF para cada página do documento (profissional, equipe ou unidade), reunidos num arquivo .zip';
  imprimir.insertAdjacentElement('afterend', b);
  const aviso = document.createElement('p');
  aviso.id = 'zipMsg';
  aviso.setAttribute('role', 'status');
  aviso.style.cssText = 'margin:8px 0 0;font-size:13px;font-weight:600;color:#1f3c72';
  aviso.hidden = true;
  (b.closest('.acoes') || b.parentNode).insertAdjacentElement('afterend', aviso);
  const dizer = (t, erro) => {
    aviso.hidden = !t;
    aviso.textContent = t || '';
    aviso.style.color = erro ? '#8a1b2a' : '#1f3c72';
  };

  let carregadas = null;
  const carregar = () =>
    (carregadas =
      carregadas ||
      VENDOR.reduce(
        (p, src) =>
          p.then(
            () =>
              new Promise((ok, falha) => {
                const s = document.createElement('script');
                s.src = src;
                s.onload = ok;
                s.onerror = () => falha(new Error('não foi possível carregar ' + src));
                document.head.appendChild(s);
              }),
          ),
        Promise.resolve(),
      ).catch((e) => {
        carregadas = null;
        throw e;
      }));

  // Nome de arquivo seguro: sem acentos trocados por lixo, sem barras nem caracteres que o Windows recusa.
  const limpar = (t) =>
    String(t || '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90);
  // Título e subtítulo da página: a faixa de identificação (nível, nome, unidade/equipe) ou, sem ela, o primeiro título.
  function rotulo(sec, i) {
    const e = sec.querySelector('.ebn');
    if (e) {
      const nivel = (e.querySelector('small') || {}).textContent || '',
        nome = (e.querySelector('b') || {}).textContent || '',
        sub = (e.querySelector('span') || {}).textContent || '';
      return { nome: limpar(nome) || 'Página ' + (i + 1), sub: limpar(sub), nivel: limpar(nivel) };
    }
    const h = sec.querySelector('h2, h3');
    return { nome: limpar(h && h.textContent) || 'Página ' + (i + 1), sub: '', nivel: '' };
  }
  const PROPS_SVG = [
    'fill',
    'stroke',
    'stroke-width',
    'stroke-dasharray',
    'stroke-linecap',
    'stroke-linejoin',
    'opacity',
    'fill-opacity',
    'stroke-opacity',
    'font-family',
    'font-size',
    'font-weight',
    'text-anchor',
    'dominant-baseline',
    'visibility',
    'display',
  ];
  // O desenho de um SVG vira imagem sem a folha de estilos da página: os estilos calculados vão para o próprio elemento.
  function fixarSvg(raiz) {
    for (const el of raiz.querySelectorAll('svg, svg *')) {
      const cs = getComputedStyle(el);
      for (const p of PROPS_SVG) {
        const v = cs.getPropertyValue(p);
        if (v) el.style.setProperty(p, v);
      }
    }
  }
  // Pontos onde a folha pode ser cortada sem partir uma linha de tabela, um quadro ou um gráfico (em px, do topo do bloco).
  function cortes(raiz) {
    const topo = raiz.getBoundingClientRect().top,
      ys = new Set();
    for (const el of raiz.querySelectorAll('tbody tr, .fic, .cards > *, p, li, svg, figure, .leg, .plc, table'))
      if (!el.closest('svg') || el.tagName.toLowerCase() === 'svg') ys.add(Math.round(el.getBoundingClientRect().bottom - topo));
    return [...ys].filter((y) => y > 0).sort((a, b2) => a - b2);
  }
  // Fatias [início, fim) de cada folha: o maior corte que cabe; sem corte na metade final da folha, corta no limite.
  function fatiar(total, alturaFolha, ys) {
    const l = [];
    let ini = 0;
    while (total - ini > alturaFolha) {
      const lim = ini + alturaFolha;
      let fim = 0;
      for (const y of ys) if (y > ini + alturaFolha * 0.5 && y <= lim) fim = y;
      fim = fim || lim;
      l.push([ini, fim]);
      ini = fim;
    }
    if (total - ini > 2) l.push([ini, total]);
    return l;
  }

  async function pdfDe(sec, i, orient, cabecalho) {
    const [lw, lh] = A4[orient],
      cw = lw - MM.ml - MM.mr,
      chFolha = lh - MM.mt - MM.mb;
    const largPx = orient === 'paisagem' ? 1040 : 720; // largura do desenho, em px de tela: define o tamanho da letra no papel
    const pxMm = cw / largPx;
    // Cópia fora da tela, com a mesma identificação (#doc) para os estilos do relatório valerem nela.
    const host = document.createElement('article');
    host.id = 'doc';
    host.setAttribute('data-zip', '');
    host.style.cssText =
      'position:fixed;left:-20000px;top:0;width:' +
      largPx +
      'px;margin:0;padding:0;border:0;box-shadow:none;background:#fff;max-width:none';
    for (const c of cabecalho) host.appendChild(c.cloneNode(true));
    const copia = sec.cloneNode(true);
    host.appendChild(copia);
    document.body.appendChild(host);
    try {
      fixarSvg(host);
      const total = Math.ceil(host.getBoundingClientRect().height);
      const ys = cortes(host);
      const escala = Math.min(2, 30000 / total);
      const tela = await window.html2canvas(host, {
        scale: escala,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        width: largPx,
        height: total,
        windowWidth: largPx,
      });
      const fatias = fatiar(total, chFolha / pxMm, ys);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: orient === 'paisagem' ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true });
      const r = rotulo(sec, i);
      pdf.setProperties({ title: r.nome + (r.sub ? ' · ' + r.sub : ''), creator: 'Painel APS · Cajamar' });
      fatias.forEach(([ini, fim], k) => {
        if (k) pdf.addPage();
        const folha = document.createElement('canvas');
        folha.width = tela.width;
        folha.height = Math.max(1, Math.round((fim - ini) * escala));
        const g = folha.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, folha.width, folha.height);
        g.drawImage(tela, 0, Math.round(ini * escala), tela.width, folha.height, 0, 0, tela.width, folha.height);
        pdf.addImage(folha.toDataURL('image/jpeg', 0.92), 'JPEG', MM.ml, MM.mt, cw, (fim - ini) * pxMm, undefined, 'FAST');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(74, 86, 112);
        // Da segunda folha em diante, o nome vai no alto, como o cabeçalho repetido da impressão.
        if (k) pdf.text((r.nome + (r.sub ? ' · ' + r.sub : '')).slice(0, 120), MM.ml, MM.mt - 5);
        pdf.text('Painel APS · Cajamar', MM.ml, lh - 8);
        pdf.text('Página ' + (k + 1) + ' de ' + fatias.length, lw - MM.mr, lh - 8, { align: 'right' });
      });
      return { blob: pdf.output('blob'), rotulo: r, folhas: fatias.length };
    } finally {
      host.remove();
    }
  }

  async function gerar() {
    const secs = [...doc.querySelectorAll('.pag')].filter((s) => !s.parentElement.closest('.pag'));
    if (!secs.length) return dizer('O documento não tem páginas para separar. Escolha um relatório com dados.', true);
    b.disabled = true;
    try {
      dizer('Preparando…');
      await carregar();
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const orientSel = document.getElementById('orient');
      const orient = orientSel && orientSel.value === 'paisagem' ? 'paisagem' : 'retrato';
      // Identificação do documento (capa e dados da emissão): tudo o que vem antes da primeira página.
      const cabecalho = [];
      for (const c of doc.children) {
        if (c.classList.contains('pag') || c.querySelector('.pag')) break;
        cabecalho.push(c);
      }
      const zip = new window.JSZip(),
        usados = new Map(),
        casas = String(secs.length).length;
      for (let i = 0; i < secs.length; i++) {
        dizer('Gerando o PDF ' + (i + 1) + ' de ' + secs.length + '…');
        const r = await pdfDe(secs[i], i, orient, cabecalho);
        let nome =
          String(i + 1).padStart(Math.max(2, casas), '0') + ' - ' + r.rotulo.nome + (r.rotulo.sub ? ' (' + r.rotulo.sub + ')' : '');
        nome = limpar(nome).slice(0, 120);
        const n = (usados.get(nome) || 0) + 1;
        usados.set(nome, n);
        zip.file(nome + (n > 1 ? ' ' + n : '') + '.pdf', r.blob);
        await new Promise((ok) => setTimeout(ok, 0)); // deixa a tela respirar entre um PDF e outro
      }
      dizer('Compactando…');
      const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      const titulo = limpar((doc.querySelector('h1') || {}).textContent || document.title.replace(/·.*$/, '')) || 'Relatório';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Painel APS - ' + titulo + '.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      dizer(secs.length + (secs.length === 1 ? ' PDF gerado' : ' PDFs gerados') + ' e reunidos no arquivo .zip.');
      if (typeof window.registrar === 'function') window.registrar('zip');
    } catch (e) {
      dizer('Não foi possível gerar o .zip: ' + (e && e.message ? e.message : 'erro inesperado') + '.', true);
    } finally {
      b.disabled = false;
    }
  }
  b.addEventListener('click', gerar);
  window.ZIP_PDF = { fatiar, limpar, rotulo };
})();
