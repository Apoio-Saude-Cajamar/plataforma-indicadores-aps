// Painel APS · boas práticas de cada nota e ações propostas. Script comum, usado pela apresentação para reuniões
// (apresentacao.js) e pelos "Pontos de melhoria" do relatório (relatorio-federal.js).
// Práticas de cada nota (o que a extensão conta por pessoa) e a ação proposta para quem ainda não cumpre.
const PRATICAS = {
  C2: {
    A: [
      '1ª consulta até 30 dias de vida',
      'Agendar a consulta do recém-nascido para a 1ª semana, a partir da alta da maternidade; o ACS confirma na visita.',
    ],
    B: [
      '9 ou mais consultas até os 2 anos',
      'Calendário de puericultura com a próxima consulta marcada na saída; busca ativa de faltosos pelo ACS.',
    ],
    C: ['9 ou mais registros de peso e altura', 'Registrar peso e comprimento ou altura em todo atendimento da criança.'],
    D: [
      '2 visitas do ACS (até 30 dias e até 6 meses)',
      'Programar a visita do ACS até 30 dias de vida e outra até 6 meses, registradas com a criança identificada.',
    ],
    E: [
      'vacinas do esquema da nota em dia',
      'Conferir a caderneta em todo contato, buscar os atrasos e registrar no PEC as doses aplicadas fora da unidade.',
    ],
  },
  C3: {
    A: [
      '1ª consulta até a 12ª semana',
      'Captação precoce: teste rápido de gravidez no acolhimento e 1ª consulta na mesma semana; o ACS identifica atraso menstrual na visita.',
    ],
    B: ['7 ou mais consultas na gestação', 'Calendário de pré-natal com a próxima consulta marcada na saída; busca ativa de faltosas.'],
    C: ['7 ou mais aferições de pressão arterial', 'Aferir e registrar a pressão arterial em toda consulta de pré-natal.'],
    D: ['7 ou mais registros de peso e altura', 'Registrar peso e altura em toda consulta de pré-natal.'],
    E: ['3 ou mais visitas do ACS na gestação', 'Programar 3 visitas do ACS na gestação, registradas com a gestante identificada.'],
    F: ['dTpa a partir da 20ª semana', 'Conferir a dTpa a partir da 20ª semana em toda consulta e vacinar na própria unidade.'],
    G: [
      'sífilis, HIV e hepatites B e C no 1º trimestre',
      'Testes rápidos de sífilis, HIV e hepatites B e C na 1ª consulta, com registro no PEC.',
    ],
    H: ['sífilis e HIV no 3º trimestre', 'Repetir sífilis e HIV no 3º trimestre, com registro no PEC.'],
    I: [
      'consulta de médico ou enfermeiro no puerpério',
      'Registrar a baixa do parto no PEC no primeiro atendimento depois do parto e fazer a consulta puerperal dentro dos 42 dias.',
    ],
    J: ['visita do ACS no puerpério', 'Visita do ACS na primeira semana depois da alta da maternidade.'],
    K: ['atendimento odontológico na gestação', 'Agendar a consulta odontológica já na 1ª consulta de pré-natal.'],
  },
  C4: {
    A: [
      'consulta de médico ou enfermeiro em 6 meses',
      'Busca ativa de quem está há mais de 6 meses sem consulta; retorno marcado na saída.',
    ],
    B: ['pressão arterial aferida em 6 meses', 'Aferir e registrar a pressão em todo contato, inclusive no acolhimento.'],
    C: ['peso e altura em 12 meses', 'Registrar peso e altura no atendimento.'],
    D: [
      '2 visitas do ACS em 12 meses',
      'Incluir as pessoas com diabetes na rota do ACS: 2 visitas no ano, com 30 dias ou mais entre elas.',
    ],
    E: ['hemoglobina glicada em 12 meses', 'Solicitar a hemoglobina glicada anual e registrar a avaliação do resultado.'],
    F: ['avaliação dos pés em 12 meses', 'Avaliação dos pés anual, registrada no PEC.'],
  },
  C5: {
    A: [
      'consulta de médico ou enfermeiro em 6 meses',
      'Busca ativa de quem está há mais de 6 meses sem consulta; retorno marcado na saída.',
    ],
    B: ['pressão arterial aferida em 6 meses', 'Aferir e registrar a pressão em todo contato, inclusive no acolhimento.'],
    C: ['peso e altura em 12 meses', 'Registrar peso e altura no atendimento.'],
    D: [
      '2 visitas do ACS em 12 meses',
      'Incluir as pessoas com hipertensão na rota do ACS: 2 visitas no ano, com 30 dias ou mais entre elas.',
    ],
  },
  C6: {
    A: ['consulta de médico ou enfermeiro em 12 meses', 'Busca ativa das pessoas idosas sem consulta no ano; agenda reservada para elas.'],
    B: ['peso e altura em 12 meses', 'Registrar peso e altura no atendimento da pessoa idosa.'],
    C: ['2 visitas do ACS em 12 meses', 'Incluir as pessoas idosas na rota do ACS: 2 visitas no ano, com 30 dias ou mais entre elas.'],
    D: [
      'vacina contra influenza em 12 meses',
      'Conferir a vacina contra influenza em todo contato e registrar as doses aplicadas fora da unidade.',
    ],
  },
};
// C2 e C3: o resultado vem de quem fechou o ciclo (o que faltou não se recupera); C4 a C6: pessoas acompanhadas agora.
const COORTE = new Set(['C2', 'C3']);
// Subitens que viram "práticas" na tela: a C7 (itens A a D) e a CVAT (cadastro e acompanhamento).
const SUBITENS = { C7: ['C7-A', 'C7-B', 'C7-C', 'C7-D'], CVAT: ['CVAT-CAD', 'CVAT-ACO'] };
const ACAO_SUB = {
  'C7-A':
    'Busca ativa de quem tem 25 a 64 anos sem exame de colo do útero no período da nota; registrar a solicitação e a avaliação do resultado.',
  'C7-B': 'Vacinação contra HPV nas escolas e conferência da caderneta das meninas de 9 a 14 anos em todo contato.',
  'C7-C':
    'Registrar o código CIAP ou CID de saúde sexual e reprodutiva da nota nos atendimentos de médico ou enfermeiro de quem tem 14 a 69 anos.',
  'C7-D': 'Solicitar a mamografia de quem tem 50 a 69 anos sem exame em 24 meses; registrar a avaliação do resultado.',
  'CVAT-CAD': 'Atualizar o cadastro individual e o do domicílio (24 meses): a pessoa com os dois atualizados conta em dobro no índice.',
  'CVAT-ACO':
    'Garantir mais de um contato em 12 meses para cada pessoa: dois tipos de atendimento ou duas visitas domiciliares realizadas.',
};
// Ações para indicadores sem práticas por pessoa (função do valor, para os que pioram dos dois lados da faixa).
const ACAO = {
  C1: (v) =>
    v != null && v > 70
      ? ['Reservar horários para a demanda do dia: acima de 70% de demanda programada a faixa volta a Regular.']
      : [
          'Organizar a agenda por ciclo de vida e condição (pré-natal, puericultura, condições crônicas) e marcar o retorno na saída.',
          'Registrar no PEC o tipo de atendimento certo (consulta agendada ou cuidado continuado).',
        ],
  B1: () => [
    'Agendar a primeira consulta odontológica programática da população vinculada, a começar por gestantes, crianças e pessoas com condições crônicas.',
  ],
  B2: () => ['Plano de tratamento com retornos marcados até a conclusão e registro do tratamento concluído.'],
  B3: (v) =>
    v != null && v < 3
      ? ['Conferir o registro das exodontias: abaixo de 3% a faixa é Regular.']
      : ['Priorizar procedimentos preventivos e restauradores e rever as indicações de extração.'],
  B4: () => [
    'Escovação supervisionada nas escolas para crianças de 6 a 12 anos, com cada participante identificado por CPF ou CNS válido.',
  ],
  B5: (v) =>
    v != null && v > 85
      ? ['Rever o registro dos procedimentos: acima de 85% a faixa é Regular.']
      : ['Ampliar os procedimentos preventivos nas consultas odontológicas.'],
  B6: () => ['Ampliar o tratamento restaurador atraumático, sobretudo em crianças e em atendimentos fora da unidade.'],
  M1: () => [
    'Seguimento das pessoas atendidas pela eMulti: retornos e atividades coletivas registrados no PEC (mais atendimentos por pessoa).',
  ],
  M2: () => [
    'Mais atendimentos e atividades coletivas compartilhados e resposta a todos os compartilhamentos do cuidado, registrados no PEC.',
  ],
  CR1: () => ['Atendimento de médico, enfermeiro ou dentista nos últimos 6 meses para as pessoas identificadas pela eCR.'],
  CR2: () => ['Pré-natal das gestantes acompanhadas pela eCR com todos os itens da nota registrados no PEC.'],
  CR3: () => ['Testes de sífilis, HIV e hepatites B e C em 12 meses para as pessoas identificadas pela eCR.'],
  CR4: () => ['Cuidado das pessoas com tuberculose acompanhadas pela eCR com os itens A a D da nota registrados no PEC.'],
  'Q14.2.1': () => [
    'Confirmar a consulta na véspera (mensagem ou ligação do ACS).',
    'Encurtar o tempo entre a marcação e a consulta e liberar as vagas desmarcadas para a demanda do dia.',
  ],
  'Q12.2': () => ['Rever a divisão do território entre as equipes que passam de 4.000 pessoas vinculadas.'],
};
