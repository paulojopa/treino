// Plano de treino atual: passado pelo Tiago (personal) em dez/2026.
// sets = séries de trabalho. reps = faixa [mín, máx]. rest = descanso em segundos.
// inc = incremento sugerido quando bate o topo da faixa (kg).
// warmup = reps de 1 série de aquecimento antes das séries de trabalho.
// plan = texto do plano mostrado no app quando difere do padrão "séries × reps".
window.PROGRAM = {
  PEITO: {
    subtitle: 'Peito · Ombro · Tríceps',
    exercises: [
      { id: 'supino-reto', name: 'Supino Reto', warmup: 20, sets: 3, reps: [8, 12], rest: 90, inc: 5, note: 'O Tiago escreveu "1x + 3x8-12", sem as reps da 1ª série. Usei 20, como nos outros treinos — ajuste se for diferente.' },
      { id: 'cross-over-12', name: 'Cross Over', sets: 3, reps: [12, 12], plan: '3 × 12+12', rest: 60, inc: 2.5, note: '12 reps + 12 para baixo em cada série. Anote a carga e as 12 primeiras.' },
      { id: 'supino-inclinado-unilateral', name: 'Supino Inclinado Unilateral + Simultâneo', sets: 4, reps: [12, 12], plan: '4 × 12 + falha', rest: 90, inc: 2, note: 'Unilateral mais simultâneo: 12 reps e depois até a falha.' },
      { id: 'elevacao-lateral-drop', name: 'Elevação Lateral (drop)', sets: 4, reps: [10, 10], plan: '4 × 10+10', rest: 60, inc: 2, note: 'Drop: 10 reps, baixa a carga e faz mais 10. Anote a carga das 10 primeiras.' },
      { id: 'triceps-testa-halter', name: 'Tríceps Testa - Halter Duplo', sets: 3, reps: [12, 12], rest: 60, inc: 2 },
      { id: 'triceps-corda', name: 'Tríceps Corda - Cross', sets: 3, reps: [15, 15], rest: 60, inc: 2.5 },
      { id: 'triceps-frances-unilateral', name: 'Tríceps Francês Unilateral - Cross', sets: 3, reps: [12, 12], rest: 60, inc: 2.5 },
    ],
  },
  COSTAS: {
    subtitle: 'Costas · Bíceps',
    exercises: [
      { id: 'pulley-aberto', name: 'Pulley Aberto', warmup: 20, sets: 3, reps: [10, 15], rest: 90, inc: 5 },
      { id: 'pull-down', name: 'Pull Down - Cross', sets: 4, reps: [15, 15], rest: 60, inc: 2.5 },
      { id: 'remada-baixa-fechada', name: 'Remada Baixa Fechada', sets: 4, reps: [8, 12], rest: 90, inc: 5 },
      { id: 'peck-deck-inverso', name: 'Peck Deck Inverso (drop)', sets: 3, reps: [10, 10], plan: '3 × 10+10', rest: 60, inc: 5, note: 'Drop: 10 reps, baixa a carga e faz mais 10. Anote a carga das 10 primeiras.' },
      { id: 'rosca-barra-w', name: 'Rosca Barra W', sets: 3, reps: [8, 12], rest: 60, inc: 2 },
      { id: 'rosca-martelo', name: 'Rosca Martelo Alternada', sets: 3, reps: [12, 12], rest: 60, inc: 2 },
      { id: 'rosca-inversa-cross', name: 'Rosca Inversa - Cross', sets: 3, reps: [12, 12], rest: 60, inc: 2.5 },
    ],
  },
  PERNAS: {
    subtitle: 'Quadríceps · Posterior · Panturrilha',
    exercises: [
      { id: 'agachamento-barra', name: 'Agachamento com Barra', warmup: 20, sets: 3, reps: [8, 12], rest: 120, inc: 5 },
      { id: 'leg-press-45', name: 'Leg Press 45°', sets: 3, reps: [8, 12], rest: 120, inc: 10 },
      { id: 'sapinho', name: 'Sapinho', sets: 4, reps: [20, 20], rest: 60, inc: 5 },
      { id: 'flexora-deitada', name: 'Flexora Deitado', sets: 3, reps: [8, 12], rest: 90, inc: 5 },
      { id: 'stiff-halter', name: 'Stiff com Halter', sets: 3, reps: [15, 15], rest: 90, inc: 2 },
      { id: 'extensora-drop', name: 'Extensora (drop)', sets: 3, reps: [10, 10], plan: '3 × 10+10', rest: 90, inc: 5, note: 'Drop: 10 reps, baixa a carga e faz mais 10. Anote a carga das 10 primeiras.' },
      { id: 'panturrilhas', name: 'Panturrilhas', sets: 4, reps: [20, 20], rest: 45, inc: 5 },
    ],
  },
  OMBROS: {
    subtitle: 'Ombros',
    exercises: [
      { id: 'desenvolvimento-halter', name: 'Desenvolvimento com Halter', sets: 3, reps: [12, 12], rest: 90, inc: 2 },
      { id: 'elevacao-lateral-cross', name: 'Elevação Lateral - Cross', sets: 3, reps: [12, 12], rest: 60, inc: 2.5 },
      { id: 'elevacao-frontal-inversa-cross', name: 'Elevação Frontal Inversa - Cross', sets: 3, reps: [12, 12], rest: 60, inc: 2.5 },
      { id: 'crucifixo-inverso-cross', name: 'Crucifixo Inverso - Cross', sets: 3, reps: [10, 10], rest: 60, inc: 2.5 },
      { id: 'remada-alta-barra-cross', name: 'Remada Alta com Barra - Cross', sets: 3, reps: [15, 15], rest: 60, inc: 2.5 },
    ],
  },
};

// Plano anterior (até dez/2026). Não aparece mais na tela de treino; fica só para o histórico e a planilha.
window.ARCHIVE = {
  PULL: {
    subtitle: 'Costas · Bíceps',
    exercises: [
      { id: 'remada-cavalinho', name: 'Remada na Máquina Cavalinho', sets: 4, reps: [6, 8], rest: 90, inc: 5 },
      { id: 'barra-fixa', name: 'Barra Fixa - Aberta - Pronada', sets: 3, reps: [6, 8], rest: 90, inc: 2.5, bodyweight: true },
      { id: 'puxada-unilateral', name: 'Puxada Unilateral', sets: 3, reps: [6, 8], rest: 90, inc: 2.5 },
      { id: 'remada-alta', name: 'Remada Alta', sets: 3, reps: [6, 8], rest: 75, inc: 2.5, note: 'Descanso de 60–90s.' },
      { id: 'rosca-barra', name: 'Rosca Direta com Barra', sets: 3, reps: [6, 8], rest: 60, inc: 2 },
      { id: 'rosca-halter-inclinado', name: 'Rosca Direta - Halter - Banco Inclinado', sets: 3, reps: [6, 8], rest: 60, inc: 2 },
      { id: 'pull-cardio', name: 'Cardio (bike/esteira)', cardio: true, minutes: 15 },
    ],
  },
  PUSH: {
    subtitle: 'Peito · Ombro · Tríceps',
    exercises: [
      { id: 'supino-inclinado-maquina', name: 'Supino Inclinado Máquina', sets: 4, reps: [6, 8], rest: 90, inc: 5 },
      { id: 'supino-reto-halter', name: 'Supino Reto Halter', sets: 3, reps: [6, 8], rest: 90, inc: 2.5 },
      { id: 'cross-over', name: 'Cross Over', sets: 3, reps: [6, 8], rest: 60, inc: 2.5 },
      { id: 'elevacao-lateral-halter', name: 'Elevação Lateral - Halter', sets: 3, reps: [6, 8], rest: 60, inc: 2 },
      { id: 'triceps-testa-polia', name: 'Tríceps Testa na Polia', seed: 'TRÍCEPS TESTA NA POLIA', sets: 3, reps: [6, 8], rest: 60, inc: 2.5 },
      { id: 'triceps-pulley', name: 'Tríceps Pulley - Barra', sets: 3, reps: [6, 8], rest: 60, inc: 2.5 },
      { id: 'push-cardio', name: 'Cardio (bike/esteira)', cardio: true, minutes: 15 },
    ],
  },
  LEGS: {
    subtitle: 'Quadríceps · Posterior · Panturrilha',
    exercises: [
      { id: 'agachamento-hack', name: 'Agachamento Hack', sets: 4, reps: [6, 8], rest: 120, inc: 5, note: 'Prioridade do dia.' },
      { id: 'extensora', name: 'Extensora Unilateral - Cadeira Articulada', seed: 'Extensora - Cadeira Articulada', sets: 3, reps: [6, 8], rest: 90, inc: 5 },
      { id: 'flexora', name: 'Cadeira Flexora - Máquina Articulada', sets: 3, reps: [6, 8], rest: 90, inc: 5 },
      { id: 'adutor', name: 'Adutor - Polia (cabo)', seed: 'Adutor - Cadeira Articulada', sets: 3, reps: [6, 8], rest: 60, inc: 5, note: 'Trocado da cadeira articulada (que tinha plateado em 140kg) — histórico antigo é da cadeira.' },
      { id: 'panturrilha-em-pe', name: 'Panturrilha em Pé', seed: 'PANTURRILHA EM PÉ', sets: 4, reps: [12, 15], rest: 45, inc: 5, note: 'Fique na faixa de 12–15 reps.' },
      { id: 'legs-cardio', name: 'Cardio (bike/esteira, leve)', cardio: true, minutes: 15 },
    ],
  },
  UPPER: {
    subtitle: 'Ombro · Costas · Peito · Abdômen',
    exercises: [
      { id: 'desenvolvimento-maquina', name: 'Desenvolvimento Máquina', seed: 'Desenvolvimento máquina', sets: 4, reps: [6, 8], rest: 90, inc: 5 },
      { id: 'remada-baixa-unilateral', name: 'Remada Baixa Unilateral - Polia', sets: 3, reps: [6, 8], rest: 90, inc: 2.5 },
      { id: 'crucifixo-maquina', name: 'Crucifixo Máquina', sets: 3, reps: [6, 8], rest: 60, inc: 5 },
      { id: 'elevacao-lateral-polia', name: 'Elevação Lateral - Polia - Unilateral', sets: 3, reps: [6, 8], rest: 60, inc: 2.5 },
      { id: 'abdominal-infra', name: 'Abdominal Infra com Anilha', sets: 3, reps: [12, 15], rest: 45, inc: 5 },
      { id: 'abdominal-supra', name: 'Abdominal Supra - Polia com Corda', sets: 3, reps: [12, 15], rest: 45, inc: 5 },
      { id: 'upper-cardio', name: 'Cardio (bike/esteira)', cardio: true, minutes: 15 },
    ],
  },
};

// Último treino do plano atual feito antes de o app passar a registrá-lo (o Paulo fez PEITO em dez/2026).
window.START_AFTER = 'PEITO';
