export type TipoLancamento = 'diaria' | 'hora';

export interface Funcionario {
  id: string;
  nome: string;
  funcao: string;
  valor_diaria: number; // 0 se não trabalhar por diária
  valor_hora: number;   // 0 se não trabalhar por hora
  criado_em: string;
}

export interface LancamentoTrabalho {
  id: string;
  funcionario_id: string;
  data: string; // formato YYYY-MM-DD
  tipo: TipoLancamento;
  dias: number;           // 1 (dia inteiro), 0.5 (meia) ou 0 se for por hora
  minutos: number;        // ex: 90 (1h 30min) ou 0 se for diária
  valor_unitario: number; // valor da diária ou da hora no dia do lançamento
  valor_total: number;    // valor já calculado e travado
  observacao?: string;
  fechamento_id: string | null; // null = em aberto | id = já pago
}

export interface Vale {
  id: string;
  funcionario_id: string;
  data: string; // formato YYYY-MM-DD
  valor: number;
  descricao: string;
  fechamento_id: string | null; // null = em aberto | id = já descontado
}

export interface FechamentoPagamento {
  id: string;
  funcionario_id: string;
  funcionario_nome: string;
  funcionario_funcao: string;
  data_fechamento: string;
  total_dias: number;
  total_minutos: number;
  valor_bruto: number;
  total_vales: number;
  valor_liquido: number;
  observacao?: string;
}

export interface ResumoFuncionario {
  funcionario: Funcionario;
  total_dias_abertos: number;
  total_minutos_abertos: number;
  valor_bruto_aberto: number;
  total_vales_abertos: number;
  valor_liquido_aberto: number;
}