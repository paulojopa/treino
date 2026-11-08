// Plano de treino. "seed" = nome do exercício no seed_data.json (quando difere do nome usado no app).
// inc = incremento sugerido quando bate o topo da faixa (kg). rest = descanso em segundos.
window.PROGRAM = {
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
