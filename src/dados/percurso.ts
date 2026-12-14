export const ETAPAS = [
  { id: 'quem', rotulo: 'Para quem' },
  { id: 'avaliar', rotulo: 'Avaliar' },
  { id: 'diagnosticar', rotulo: 'Diagnosticar' },
  { id: 'tratar', rotulo: 'Tratar' },
  { id: 'acompanhar', rotulo: 'Acompanhar' },
  { id: 'referenciar', rotulo: 'Referenciar' },
] as const;

/** Tipos da página «Lacunas de cuidado» do site, mais «referência», necessário para as acções do PEN. */
export const TIPOS_LACUNA = [
  { id: 'rastreio', rotulo: 'Rastreio', pergunta: 'Quem devia ter sido rastreado e não foi?' },
  { id: 'diagnostico', rotulo: 'Diagnóstico', pergunta: 'Quem tem valores alterados sem diagnóstico confirmado?' },
  { id: 'tratamento', rotulo: 'Tratamento', pergunta: 'Quem tem diagnóstico e não tem o tratamento recomendado?' },
  { id: 'monitorizacao', rotulo: 'Monitorização', pergunta: 'Quem não tem o exame ou a avaliação devida no prazo?' },
  { id: 'controlo', rotulo: 'Controlo', pergunta: 'Quem está em tratamento e não atingiu a meta?' },
  { id: 'intensificacao', rotulo: 'Intensificação', pergunta: 'Quem está fora da meta e não teve alteração do tratamento?' },
  { id: 'continuidade', rotulo: 'Continuidade', pergunta: 'Quem não voltou?' },
  { id: 'referencia', rotulo: 'Referência', pergunta: 'Quem devia ter sido referenciado e não foi?' },
] as const;

export const ESTADOS = {
  oms: { rotulo: 'Texto da OMS', explicacao: 'Transcrito do PEN da OMS. Ainda não foi adaptado nem validado para Angola.' },
  adaptacao: { rotulo: 'Em adaptação', explicacao: 'Em revisão pelo grupo técnico.' },
  validado: { rotulo: 'Validado para Angola', explicacao: 'Aprovado para uso em Angola.' },
  preparacao: { rotulo: 'Em preparação', explicacao: 'O conteúdo ainda não está disponível na aplicação.' },
} as const;

export const CATEGORIAS = ['Médico de família', 'Médico generalista', 'Endocrinologista', 'Cardiologista', 'Outro médico especialista',
  'Enfermeiro', 'Técnico de enfermagem', 'Farmacêutico', 'Técnico de laboratório', 'Nutricionista', 'Agente de saúde', 'Gestor', 'Docente ou investigador', 'Estudante', 'Outra'];
export const NIVEIS = ['Posto de saúde', 'Centro de saúde', 'Hospital municipal', 'Hospital geral ou provincial', 'Hospital central ou nacional', 'Gabinete ou direcção de saúde', 'Universidade ou escola', 'Outro'];
export const PROVINCIAS = ['Bengo', 'Benguela', 'Bié', 'Cabinda', 'Cuando', 'Cuanza Norte', 'Cuanza Sul', 'Cubango', 'Cunene', 'Huambo', 'Huíla',
  'Icolo e Bengo', 'Luanda', 'Lunda Norte', 'Lunda Sul', 'Malanje', 'Moxico', 'Moxico Leste', 'Namibe', 'Uíge', 'Zaire', 'Fora de Angola'];
export const CONDICOES = ['Hipertensão', 'Diabetes', 'Outras doenças cardiovasculares', 'Asma', 'DPOC', 'Cancro do colo do útero', 'Cancro da mama', 'Cuidados paliativos', 'Saúde materna', 'Saúde infantil'];
export const AVISO_VERSAO = '2026-12';
