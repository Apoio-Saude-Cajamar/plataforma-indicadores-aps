// Catálogo dos indicadores coletados nesta versão.
// tipo: 'pontos' (média de pontuação 0-100), 'percentual' (numerador/denominador), 'razao' (numerador ÷ denominador),
//       'nota' (nota composta) ou 'contagem'.
// precisao: 'exato' | 'aproximado' | 'piso' (o valor real é igual ou maior). margem: texto do balão (i) com a justificativa.
var CATALOGO = {
  'Q12.2': { nome: 'Pessoas vinculadas por equipe', tipo: 'contagem', meta: '≤ 4.000 por equipe', fonte: 'Cidadãos vinculados' },
  'Q14.2.1': {
    nome: 'Absenteísmo de consultas',
    tipo: 'percentual',
    meta: '≤ 19,59%',
    fonte: 'Gerencial de absenteísmo + gerencial de atendimentos',
    formula: 'faltas ÷ (atendimentos + faltas)',
  },
  C1: {
    nome: 'Mais acesso (demanda programada)',
    tipo: 'percentual',
    fonte: 'Gerencial de atendimentos',
    formula: '(consulta agendada + programada/cuidado continuado) ÷ todos os tipos; CBOs e equipes eSF/eAP da Nota C1',
    nota: 'escuta inicial lida do relatório de atendimento individual',
  },
  C2: {
    nome: 'Cuidado no desenvolvimento infantil',
    tipo: 'pontos',
    fonte: 'Condições de saúde · Desenvolvimento infantil (0 a 2 anos completos), lida no começo do mês pelo Coletor APS',
    formula: 'soma dos pontos ÷ crianças que fazem 2 anos no mês (5 boas práticas de 20 pontos, contadas até a véspera dos 2 anos)',
    denominador: 'crianças vinculadas à equipe que completam 2 anos no mês (NT nº 8/2026-DEAPS/SAPS/MS); a página Quem fecha o ciclo mostra o grupo por equipe',
    nota: 'Mês sem a leitura de quem fecha o ciclo: sem nota (“aguardando a leitura”). Mês lido sem nenhuma criança fazendo 2 anos: fora da apuração. A situação de todas as crianças até 2 anos aparece só como acompanhamento.',
    precisao: 'aproximado',
    margem:
      'A leitura é feita no começo do mês: o que for registrado no PEC depois dela entra numa nova leitura do mesmo mês. Em mês lido depois do fim, as contagens do PEC (consultas, peso e altura) das crianças que já tinham 2 anos podem incluir registros posteriores ao aniversário.',
  },
  C3: {
    nome: 'Cuidado na gestação e puerpério',
    tipo: 'pontos',
    fonte: 'Condições de saúde · Gestação e puerpério, lida no começo do mês pelo Coletor APS ou todo dia pelo Coração de Mãe',
    formula: 'soma dos pontos ÷ gestações que chegam ao 42º dia de puerpério no mês (prática A vale 10; B a K, 9 cada)',
    denominador:
      'gestações das gestantes vinculadas à equipe que fecham o ciclo no mês: 42 dias depois do parto com baixa no PEC; sem a baixa, 336 dias depois da DUM (Nota C3: 294 dias de gestação e 42 de puerpério)',
    nota: 'Mês sem a leitura de quem fecha o ciclo: sem nota (“aguardando a leitura”). Aborto, mudança de território ou de equipe e óbito registrados tiram a gestação da conta. Em eAP, as visitas do ACS (E e J) contam como cumpridas.',
    precisao: 'aproximado',
    margem:
      'A lista do PEC não traz a data do parto: na leitura do Coletor, toda gestação fecha 336 dias depois da DUM; no Coração de Mãe, vale o parto quando o PEC já tem a baixa. A lista zera o exame do 3º trimestre (prática H) depois do 294º dia: o Coletor estima a prática H pela proporção de gestantes da equipe com 266 a 294 dias que já têm o exame; o Coração de Mãe guarda o exame visto antes. Gestação com baixa no PEC que já saiu da lista não entra na leitura do Coletor. Quando há as duas fontes, vale o envio mais recente de cada equipe.',
  },
  S20: { nome: 'Cuidado na gestação e puerpério (macro)', tipo: 'pontos', fonte: 'Igual à C3' },
  S3: {
    nome: 'Pré-natal com 7 ou mais consultas',
    tipo: 'percentual',
    meta: '100% das gestantes',
    fonte: 'Condições de saúde · Gestação e puerpério',
  },
  S4: { nome: 'Exame de sífilis no 1º e no 3º trimestres', tipo: 'percentual', fonte: 'Condições de saúde · Gestação e puerpério' },
  C4: { nome: 'Cuidado da pessoa com diabetes', tipo: 'pontos', fonte: 'Condições de saúde · Diabetes' },
  C5: { nome: 'Cuidado da pessoa com hipertensão', tipo: 'pontos', fonte: 'Condições de saúde · Hipertensão' },
  C6: { nome: 'Cuidado da pessoa idosa', tipo: 'pontos', fonte: 'Condições de saúde · Pessoa idosa' },
  CVAT: {
    nome: 'Cadastro e acompanhamento territorial',
    tipo: 'nota',
    fonte: 'Vinculados + Condições de saúde · Geral + território',
    formula: 'escore do cadastro (até 3) + escore do acompanhamento (até 7); sem o bônus de satisfação',
    nota: 'acima da equipe, o escore usa a soma dos ponderados ÷ soma dos parâmetros',
    precisao: 'aproximado',
    margem:
      'Soma dos escores de cadastro (por pessoa, NT 30/2025) e acompanhamento (piso). O bônus de satisfação (+0,15 ou +0,30) não é considerado, por decisão da gestão. O Bolsa Família (peso 1,3) é lido do marcador do PEC; o BPC não consta no PEC e fica de fora (nota informativa).',
  },
  'CVAT-CAD': {
    nome: 'CVAT · índice de cadastro',
    tipo: 'percentual',
    fonte: 'Cidadãos vinculados + imóveis do acompanhamento do território',
    formula:
      '(pessoas só com o cadastro individual em 24 meses × 0,75 + pessoas com o cadastro individual e o domicílio em 24 meses × 1,5) ÷ parâmetro da equipe',
    nota: 'domicílio por pessoa: imóvel atualizado em 24 meses em que a pessoa consta como moradora',
    precisao: 'aproximado',
    margem:
      'Segue a NT 30/2025 pessoa a pessoa: conta 1,5 quem tem a ficha de cadastro individual (CDS) atualizada em 24 meses e consta como morador, em família sem inconsistência, de um imóvel com o cadastro atualizado em 24 meses; conta 0,75 quem só tem a ficha individual em dia. A ligação entre a pessoa e o imóvel vem da lista de imóveis do Acompanhamento do território (uma consulta por rua, sem abrir casa por casa) e fica só na memória. O Siaps aplica a própria validação, que pode diferir em alguns casos. Se a lista de imóveis não puder ser lida, a extensão avisa e volta à estimativa pela fração de imóveis atualizados da microárea.',
  },
  'CVAT-ACO': {
    nome: 'CVAT · índice de acompanhamento',
    tipo: 'percentual',
    fonte: 'Condições de saúde · Geral + visitas dos imóveis (acompanhamento do território)',
    formula:
      'pessoas com mais de um contato em 12 meses (tipos diferentes de atendimento ou 2 visitas domiciliares realizadas), pesos 1,0 / 1,2 / 1,3 / 2,5 ÷ parâmetro da equipe',
    nota: 'piso: o PEC dá só a data do último atendimento de cada tipo',
    precisao: 'piso',
    margem:
      'Conta quem teve, em 12 meses, contatos de dois tipos diferentes (médico, enfermagem, odontologia, visita) ou duas ou mais visitas domiciliares realizadas, como a NT 30/2025 aceita (visita com desfecho ausente ou recusada não conta). As visitas vêm do histórico de cada imóvel e são ligadas à pessoa pela casa e pela data de nascimento, só na memória. Ainda fica de fora quem teve só duas consultas do mesmo tipo, atividade coletiva ou vacina: o valor real é igual ou maior. O Bolsa Família (peso 1,3) é lido do marcador do PEC; o BPC não consta no PEC.',
  },
  C7: {
    nome: 'Cuidado da mulher na prevenção do câncer',
    tipo: 'nota',
    fonte: 'Condições de saúde · Saúde da mulher',
    formula: 'A×20 + B×30 + C×30 + D×20, cada item = cumpridas ÷ pessoas da faixa',
    precisao: 'aproximado',
    margem:
      'Itens A, B e D seguem a nota. O item C é aproximado (ver C7 · C) e pesa 30 pontos: um erro de 10 pontos percentuais no item C muda a nota em cerca de 3 pontos.',
  },
  'C7-A': {
    nome: 'C7 · A: rastreamento do colo do útero (25 a 64 anos)',
    tipo: 'percentual',
    fonte: 'Saúde da mulher',
    formula: 'exame de colo solicitado ou avaliado em 36 meses (HPV molecular: 60) ÷ pessoas de 25 a 64 anos',
  },
  'C7-B': {
    nome: 'C7 · B: vacina HPV (9 a 14 anos)',
    tipo: 'percentual',
    fonte: 'Saúde da mulher',
    formula: 'com ao menos uma dose de HPV ÷ meninas de 9 a 14 anos',
  },
  'C7-C': {
    nome: 'C7 · C: consulta de saúde sexual e reprodutiva (14 a 69 anos)',
    tipo: 'percentual',
    fonte: 'Condições de saúde · Geral, por código',
    formula: 'com código CIAP/CID da nota e atendimento médico ou de enfermagem em 12 meses ÷ pessoas de 14 a 69 anos',
    nota: 'aproximado: o PEC não informa a data do código, só a do último atendimento',
    precisao: 'aproximado',
    margem:
      'Conta quem tem algum código CIAP/CID da nota e atendimento de médico ou enfermeiro em 12 meses. O PEC não informa quando o código foi registrado, então entra quem teve o código em qualquer data: o valor real tende a ser menor (até uns 10 pontos percentuais a menos, conforme a equipe). O PEC também não separa o profissional que registrou o código.',
  },
  'C7-D': {
    nome: 'C7 · D: rastreamento de mama (50 a 69 anos)',
    tipo: 'percentual',
    fonte: 'Saúde da mulher',
    formula: 'mamografia solicitada, realizada ou avaliada em 24 meses ÷ pessoas de 50 a 69 anos',
  },
  CR1: { nome: 'Mais acesso à eCR', tipo: 'percentual', fonte: 'Condições de saúde · Geral (equipe eCR)' },
  CR2: {
    nome: 'Cuidado na gestação (eCR)',
    tipo: 'pontos',
    fonte: 'Condições de saúde · Gestação (equipe eCR)',
    nota: 'item A aproximado: o PEC não separa as consultas por trimestre',
    precisao: 'aproximado',
    margem:
      'Item A exige 1 consulta por trimestre; o PEC dá o total e as consultas até 12 semanas, então o item conta 3 ou mais consultas com ao menos 1 no 1º trimestre.',
  },
  CR3: {
    nome: 'Rastreio de IST (eCR)',
    tipo: 'pontos',
    fonte: 'Condições de saúde (equipe eCR)',
    formula: '25 pontos por teste de sífilis, HIV, hepatite B e C em 12 meses ÷ pessoas identificadas em 12 meses',
  },
  CR4: {
    nome: 'Cuidado da pessoa com tuberculose (eCR)',
    tipo: 'pontos',
    fonte: 'Condições de saúde (CID A15 a A17) + relatório de atendimento individual filtrado por tuberculose',
    precisao: 'aproximado',
    margem:
      'Sem consulta a prontuário: a extensão usa só listas e totais. Pessoas com tuberculose e item D (teste de HIV) são exatos. Itens A, B e C vêm de totais do relatório filtrado por tuberculose, que não diz a quem pertence cada consulta ou exame: o valor mostrado é o teto (cada registro atribuído a uma pessoa diferente) e a faixa mínima a máxima acompanha o resultado. Com poucas pessoas, a diferença pode ser grande (com 2 pessoas, um item vai de 0 a 100%). A leitura pessoa a pessoa só entra se a gestão autorizar.',
  },
  VINC6A12: { nome: 'Crianças de 6 a 12 anos vinculadas', tipo: 'contagem', fonte: 'Cidadãos vinculados' },
  B1: {
    nome: 'Primeira consulta programada',
    tipo: 'percentual',
    fonte: 'Relatório de atendimento odontológico · Tipo de consulta',
    formula: 'primeiras consultas odontológicas programáticas ÷ pessoas vinculadas à eSF/eAP de referência',
    nota: 'conta registros; a nota do MS conta cada pessoa uma vez em 12 meses',
    precisao: 'aproximado',
    margem:
      'Conta registros de primeira consulta programática no mês. A nota conta cada pessoa uma vez em 12 meses por dentista; repetições são raras, a diferença tende a ser pequena.',
  },
  B2: {
    nome: 'Tratamento concluído',
    tipo: 'percentual',
    fonte: 'Relatório de atendimento odontológico · Conduta / desfecho (só cirurgiões-dentistas da APS: CBO 223293 e 223208)',
    formula: 'tratamentos concluídos ÷ primeiras consultas programáticas',
  },
  B3: {
    nome: 'Taxa de exodontia',
    tipo: 'percentual',
    fonte: 'Relatório de atendimento odontológico · Procedimentos (só cirurgiões-dentistas da APS: CBO 223293 e 223208)',
    formula: 'exodontias de dente permanente ÷ procedimentos preventivos, curativos e exodontias (códigos da Nota B3)',
  },
  B4: {
    nome: 'Escovação supervisionada (6 a 12 anos)',
    tipo: 'percentual',
    fonte: 'Atividades coletivas · Escovação dental supervisionada',
    formula:
      'crianças de 6 a 12 anos nas escovações supervisionadas da eSB (dentista, TSB ou ASB, com CPF ou CNS válido) ÷ crianças de 6 a 12 anos vinculadas à eSF/eAP de referência',
  },
  B5: {
    nome: 'Procedimentos odontológicos preventivos',
    tipo: 'percentual',
    fonte: 'Relatório de atendimento odontológico · Procedimentos (só cirurgiões-dentistas da APS: CBO 223293 e 223208)',
    formula: 'procedimentos preventivos ÷ procedimentos individuais (códigos da Nota B5)',
  },
  B6: {
    nome: 'Tratamento restaurador atraumático',
    tipo: 'percentual',
    fonte: 'Relatório de atendimento odontológico · Procedimentos (só cirurgiões-dentistas da APS: CBO 223293 e 223208)',
    formula: 'TRA ÷ procedimentos restauradores, sem amálgama (códigos da Nota B6)',
  },
  'TERR-ATU': {
    nome: 'Imóveis com cadastro atualizado',
    tipo: 'percentual',
    fonte: 'Acompanhamento do território',
    formula: 'imóveis atualizados há menos de 1 ano ÷ imóveis das microáreas da equipe (sem a FA)',
    nota: 'o PEC conta 1 ano; a CVAT aceita até 24 meses, então este número é um piso',
    precisao: 'piso',
  },
  'TERR-COMP': {
    nome: 'Imóveis com cadastro completo',
    tipo: 'percentual',
    fonte: 'Acompanhamento do território',
    formula: 'imóveis com cadastro completo ÷ imóveis não recusados (sem a FA)',
  },
  'TERR-VIS': {
    nome: 'Domicílios visitados no mês',
    tipo: 'percentual',
    fonte: 'Acompanhamento do território',
    formula: 'domicílios visitados no mês da coleta ÷ domicílios avaliados (sem a FA)',
    nota: 'o PEC mostra só o mês corrente: colete no fim do mês',
  },
  'TERR-FA': {
    nome: 'Imóveis fora de área (FA)',
    tipo: 'contagem',
    fonte: 'Acompanhamento do território',
    nota: 'fica fora da CVAT; guardado para planejamento',
  },
  M2: {
    nome: 'Ações interprofissionais da eMulti',
    tipo: 'percentual',
    fonte: 'Gerencial de atendimentos (atendimento compartilhado) + atividades coletivas + compartilhamento do cuidado (PEC)',
    formula:
      '(atendimentos individuais compartilhados + atividades coletivas compartilhadas + compartilhamentos do cuidado respondidos) ÷ (atendimentos individuais + atividades coletivas + compartilhamentos do cuidado respondidos), por equipe (NT 44/2026)',
    precisao: 'aproximado',
    margem:
      'Atividade coletiva compartilhada: 2 ou mais profissionais de nível superior ou médio, pessoas diferentes (CPF/CNS), pelo menos 1 com CBO de eMulti; reunião só conta com o tema discussão de caso/PTS. O compartilhamento do cuidado é a contagem das solicitações respondidas pela eMulti no mês (a data usada é a do filtro do PEC). O atendimento individual compartilhado usa o campo do relatório do PEC, que pode não coincidir com a regra da nota (2 ou mais profissionais de nível superior com CNS diferentes); quando o profissional da eMulti é o segundo profissional num atendimento registrado por outra equipe, o registro fica com a outra equipe e não entra aqui. Ainda não entram: atendimento odontológico compartilhado e o desconto de registros em duplicata no mesmo dia. O cálculo é mensal, para acompanhamento; a nota oficial usa os últimos 4 meses. Faixas da nota: Ótimo > 5; Bom > 2,5 e ≤ 5; Suficiente > 1 e ≤ 2,5; Regular ≤ 1 (a nota não deixa claro em que unidade; por isso o Painel mostra o percentual sem classificar).',
  },
  M1: {
    nome: 'Média de atendimentos por pessoa (eMulti)',
    tipo: 'razao',
    fonte: 'Gerencial de atendimentos + lista de atendimentos + atividades coletivas (últimos 4 meses)',
    formula:
      '(atendimentos individuais + participações em atividades coletivas) ÷ pessoas diferentes atendidas, nos últimos 4 meses até o mês da coleta (NT 43/2026)',
    precisao: 'aproximado',
    margem:
      'Pessoas diferentes vêm da lista de atendimentos do PEC e dos participantes das atividades. Atendimentos lançados só em ficha CDS não mostram a pessoa: foram estimados com a mesma proporção de pessoas por atendimento. A faixa vai do caso em que todos são pessoas já contadas (média maior) ao caso em que todos são pessoas novas (média menor). Só entram os CBOs da eMulti listados na NT 43/2026. Cada pessoa conta uma vez por equipe eMulti no denominador, mesmo com vários atendimentos em dias diferentes (o numerador conta todos). Na parte coletiva, só entram participantes com CPF ou CNS válido (como pede a nota). A nota usa só pessoas com CPF ou CNS válido; o numerador do gerencial pode incluir atendimentos sem pessoa identificada, e atendimentos em que o profissional da eMulti é secundário em outra equipe não entram. Faixas: Ótimo > 3; Bom > 2 e ≤ 3; Suficiente > 1 e ≤ 2; Regular ≤ 1.',
  },
};

// Numerador e denominador de cada indicador, para o balão (i). Texto fixo; os totais do recorte aparecem na "Conta deste recorte".
var DEFINICAO = {
  'Q14.2.1': ['faltas (não compareceu e não aguardou) nas agendas da equipe', 'atendimentos realizados + faltas'],
  C1: [
    'atendimentos individuais de consulta agendada e de programada/cuidado continuado (CBOs e equipes eSF/eAP da Nota C1)',
    'atendimentos individuais dos mesmos CBOs e equipes, de todos os tipos de atendimento',
  ],
  C2: [
    'soma dos pontos das crianças com até 2 anos (20 pontos por item cumprido: A 1ª consulta até 30 dias, B 9 ou mais consultas, C 9 ou mais medições de peso e altura, D duas visitas no prazo, E vacinas do esquema)',
    'crianças com até 2 anos vinculadas à equipe (nota = soma dos pontos ÷ crianças)',
  ],
  C3: [
    'soma dos pontos das gestantes e puérperas (10 pontos no item A e 9 em cada item de B a K)',
    'gestantes e puérperas vinculadas à equipe (gestação até 294 dias e puerpério até 42 dias depois)',
  ],
  S20: ['soma dos pontos das gestantes e puérperas (igual à C3)', 'gestantes e puérperas vinculadas à equipe'],
  S3: ['gestantes com 7 ou mais consultas de pré-natal', 'gestantes vinculadas à equipe'],
  S4: ['gestantes com exame de sífilis no 1º e no 3º trimestres', 'gestantes vinculadas à equipe'],
  C4: [
    'soma dos pontos das pessoas com diabetes (20 pontos nos itens A e D; 15 em B, C, E e F)',
    'pessoas com diabetes vinculadas à equipe (nota = soma dos pontos ÷ pessoas)',
  ],
  C5: [
    'soma dos pontos das pessoas com hipertensão (25 pontos por item cumprido, A a D)',
    'pessoas com hipertensão vinculadas à equipe (nota = soma dos pontos ÷ pessoas)',
  ],
  C6: [
    'soma dos pontos das pessoas idosas (25 pontos por item: consulta médica ou de enfermagem em 12 meses, peso e altura, duas visitas, vacina de influenza)',
    'pessoas idosas vinculadas à equipe (nota = soma dos pontos ÷ pessoas)',
  ],
  C7: [
    'cada item da nota: pessoas que cumpriram o item (A colo do útero, B vacina HPV, C saúde sexual e reprodutiva, D mamografia)',
    'cada item: pessoas da faixa etária do item; nota = A×20 + B×30 + C×30 + D×20',
  ],
  'C7-A': ['mulheres de 25 a 64 anos com exame de colo do útero solicitado ou avaliado em 36 meses', 'pessoas de 25 a 64 anos'],
  'C7-B': ['meninas de 9 a 14 anos com ao menos uma dose de HPV', 'meninas de 9 a 14 anos'],
  'C7-C': [
    'pessoas de 14 a 69 anos com código CIAP/CID da nota e atendimento médico ou de enfermagem em 12 meses',
    'pessoas de 14 a 69 anos',
  ],
  'C7-D': ['pessoas de 50 a 69 anos com mamografia solicitada, realizada ou avaliada em 24 meses', 'pessoas de 50 a 69 anos'],
  CVAT: ['escore do cadastro (até 3) + escore do acompanhamento (até 7)', 'cada escore = soma ponderada ÷ parâmetro da equipe'],
  'CVAT-CAD': [
    'pessoas com o cadastro individual atualizado em 24 meses × 0,75, ou × 1,5 quando o imóvel onde moram também foi atualizado em 24 meses',
    'parâmetro de pessoas da equipe (pelo porte do município)',
  ],
  'CVAT-ACO': [
    'pessoas com mais de um contato em 12 meses (dois tipos de atendimento ou 2 visitas domiciliares realizadas), ponderadas pelo perfil (pesos 1,0; 1,2; 1,3; 2,5)',
    'parâmetro de pessoas da equipe',
  ],
  CR1: [
    'pessoas identificadas na eCR com atendimento de médico, enfermeiro ou dentista nos últimos 6 meses',
    'pessoas identificadas na eCR nos últimos 12 meses',
  ],
  CR2: ['soma dos pontos das gestantes da eCR (A 30, B 20, C 20, D 20, E 10)', 'gestantes da eCR (nota = soma dos pontos ÷ gestantes)'],
  CR3: ['soma dos pontos: 25 por teste de sífilis, HIV, hepatite B e hepatite C em 12 meses', 'pessoas identificadas na eCR em 12 meses'],
  CR4: ['soma dos pontos das pessoas com tuberculose (itens A a D)', 'pessoas com tuberculose (CID A15 a A17) na eCR'],
  B1: ['primeiras consultas odontológicas programáticas', 'pessoas vinculadas à eSF/eAP de referência da eSB'],
  B2: ['tratamentos odontológicos concluídos', 'primeiras consultas odontológicas programáticas'],
  B3: ['exodontias de dente permanente', 'procedimentos preventivos, curativos e exodontias (códigos da Nota B3)'],
  B4: [
    'crianças de 6 a 12 anos, com CPF ou CNS válido, nas escovações supervisionadas da eSB (cirurgião-dentista, TSB ou ASB)',
    'crianças de 6 a 12 anos vinculadas à eSF/eAP de referência',
  ],
  B5: ['procedimentos odontológicos preventivos', 'procedimentos individuais (códigos da Nota B5)'],
  B6: ['tratamentos restauradores atraumáticos (TRA, 0307010074)', 'procedimentos restauradores sem amálgama (códigos da Nota B6)'],
  M1: [
    'atendimentos individuais (agenda) + participações em atividades coletivas dos profissionais da eMulti, nos últimos 4 meses',
    'pessoas diferentes atendidas ou participantes, nos mesmos 4 meses',
  ],
  M2: [
    'atendimentos individuais compartilhados + atividades coletivas compartilhadas + compartilhamentos do cuidado respondidos',
    'atendimentos individuais + atividades coletivas + compartilhamentos do cuidado respondidos',
  ],
};
Object.keys(DEFINICAO).forEach(function (c) {
  if (CATALOGO[c]) {
    CATALOGO[c].numerador = DEFINICAO[c][0];
    CATALOGO[c].denominador = DEFINICAO[c][1];
  }
});
