import { Injectable } from '@angular/core';
import {
  FechamentoPagamento,
  Funcionario,
  LancamentoTrabalho,
  ResumoFuncionario,
  Vale,
} from '../controle.models';

const STORAGE_KEYS = {
  funcionarios: 'mg_utilidades_v1_funcionarios',
  lancamentos: 'mg_utilidades_v1_lancamentos',
  vales: 'mg_utilidades_v1_vales',
  fechamentos: 'mg_utilidades_v1_fechamentos',
} as const;

@Injectable({
  providedIn: 'root',
})
export class ControleService {
  // =========================================================================
  // FUNCIONÁRIOS
  // =========================================================================

  async getFuncionarios(): Promise<Funcionario[]> {
    const lista = this.lerStorage<Funcionario>(STORAGE_KEYS.funcionarios);
    return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  async getFuncionarioById(id: string): Promise<Funcionario | undefined> {
    const lista = this.lerStorage<Funcionario>(STORAGE_KEYS.funcionarios);
    return lista.find((f) => f.id === id);
  }

  async salvarFuncionario(dados: {
    id?: string;
    nome: string;
    funcao: string;
    valor_diaria: number;
    valor_hora: number;
  }): Promise<Funcionario> {
    const nome = this.limparTexto(dados.nome, 100);
    const funcao = this.limparTexto(dados.funcao, 80);

    if (!nome) {
      throw new Error('Informe o nome do funcionário.');
    }

    const valorDiaria = this.validarNumeroNaoNegativo(
      dados.valor_diaria,
      'Valor da diária'
    );
    const valorHora = this.validarNumeroNaoNegativo(
      dados.valor_hora,
      'Valor da hora'
    );

    if (valorDiaria === 0 && valorHora === 0) {
      throw new Error('Informe o valor da diária, o valor da hora, ou ambos.');
    }

    const lista = this.lerStorage<Funcionario>(STORAGE_KEYS.funcionarios);

    if (dados.id) {
      const indice = lista.findIndex((f) => f.id === dados.id);
      if (indice === -1) {
        throw new Error('Funcionário não encontrado para edição.');
      }

      const atualizado: Funcionario = {
        ...lista[indice],
        nome,
        funcao,
        valor_diaria: valorDiaria,
        valor_hora: valorHora,
      };

      lista[indice] = atualizado;
      this.salvarStorage(STORAGE_KEYS.funcionarios, lista);
      return { ...atualizado };
    }

    const novo: Funcionario = {
      id: this.gerarId(),
      nome,
      funcao,
      valor_diaria: valorDiaria,
      valor_hora: valorHora,
      criado_em: new Date().toISOString(),
    };

    lista.push(novo);
    this.salvarStorage(STORAGE_KEYS.funcionarios, lista);
    return { ...novo };
  }

  async excluirFuncionario(id: string): Promise<void> {
    const funcionarios = this.lerStorage<Funcionario>(STORAGE_KEYS.funcionarios);
    const existe = funcionarios.some((f) => f.id === id);

    if (!existe) {
      throw new Error('Funcionário não encontrado.');
    }

    // Remove o cadastro e apenas pendências em aberto; histórico fechado permanece intacto
    const funcionariosRestantes = funcionarios.filter((f) => f.id !== id);
    const lancamentosRestantes = this.lerStorage<LancamentoTrabalho>(
      STORAGE_KEYS.lancamentos
    ).filter((l) => !(l.funcionario_id === id && l.fechamento_id === null));
    const valesRestantes = this.lerStorage<Vale>(STORAGE_KEYS.vales).filter(
      (v) => !(v.funcionario_id === id && v.fechamento_id === null)
    );

    this.salvarStorage(STORAGE_KEYS.funcionarios, funcionariosRestantes);
    this.salvarStorage(STORAGE_KEYS.lancamentos, lancamentosRestantes);
    this.salvarStorage(STORAGE_KEYS.vales, valesRestantes);
  }

  // =========================================================================
  // LANÇAMENTOS DE TRABALHO (DIÁRIAS E HORAS)
  // =========================================================================

  async getLancamentosAbertos(
    funcionarioId: string
  ): Promise<LancamentoTrabalho[]> {
    return this.lerStorage<LancamentoTrabalho>(STORAGE_KEYS.lancamentos)
      .filter((l) => l.funcionario_id === funcionarioId && l.fechamento_id === null)
      .sort((a, b) => b.data.localeCompare(a.data));
  }

  async getLancamentosPorFechamento(
    fechamentoId: string
  ): Promise<LancamentoTrabalho[]> {
    return this.lerStorage<LancamentoTrabalho>(STORAGE_KEYS.lancamentos)
      .filter((l) => l.fechamento_id === fechamentoId)
      .sort((a, b) => b.data.localeCompare(a.data));
  }

  async adicionarDiaria(dados: {
    funcionario_id: string;
    data: string;
    dias: number;
    valor_unitario?: number;
    observacao?: string;
  }): Promise<LancamentoTrabalho> {
    const funcionario = await this.getFuncionarioById(dados.funcionario_id);
    if (!funcionario) {
      throw new Error('Funcionário não encontrado.');
    }

    const data = this.validarDataISO(dados.data);
    const dias = this.validarNumeroPositivo(dados.dias, 'Quantidade de dias');

    if (dias > 31) {
      throw new Error('A quantidade de dias por lançamento não pode passar de 31.');
    }

    const valorUnitario = this.validarNumeroPositivo(
      dados.valor_unitario ?? funcionario.valor_diaria,
      'Valor da diária'
    );

    const novo: LancamentoTrabalho = {
      id: this.gerarId(),
      funcionario_id: funcionario.id,
      data,
      tipo: 'diaria',
      dias,
      minutos: 0,
      valor_unitario: valorUnitario,
      valor_total: this.arredondar(dias * valorUnitario),
      observacao: this.limparTexto(dados.observacao ?? '', 150) || undefined,
      fechamento_id: null,
    };

    const lista = this.lerStorage<LancamentoTrabalho>(STORAGE_KEYS.lancamentos);
    lista.push(novo);
    this.salvarStorage(STORAGE_KEYS.lancamentos, lista);
    return { ...novo };
  }

  async adicionarHoras(dados: {
    funcionario_id: string;
    data: string;
    minutos: number;
    valor_unitario?: number;
    observacao?: string;
  }): Promise<LancamentoTrabalho> {
    const funcionario = await this.getFuncionarioById(dados.funcionario_id);
    if (!funcionario) {
      throw new Error('Funcionário não encontrado.');
    }

    const data = this.validarDataISO(dados.data);

    if (!Number.isInteger(dados.minutos) || dados.minutos <= 0 || dados.minutos > 1440) {
      throw new Error('Informe um tempo válido entre 1 minuto e 24 horas.');
    }

    const valorUnitario = this.validarNumeroPositivo(
      dados.valor_unitario ?? funcionario.valor_hora,
      'Valor da hora'
    );

    const novo: LancamentoTrabalho = {
      id: this.gerarId(),
      funcionario_id: funcionario.id,
      data,
      tipo: 'hora',
      dias: 0,
      minutos: dados.minutos,
      valor_unitario: valorUnitario,
      valor_total: this.arredondar((dados.minutos / 60) * valorUnitario),
      observacao: this.limparTexto(dados.observacao ?? '', 150) || undefined,
      fechamento_id: null,
    };

    const lista = this.lerStorage<LancamentoTrabalho>(STORAGE_KEYS.lancamentos);
    lista.push(novo);
    this.salvarStorage(STORAGE_KEYS.lancamentos, lista);
    return { ...novo };
  }

  async excluirLancamento(id: string): Promise<void> {
    const lista = this.lerStorage<LancamentoTrabalho>(STORAGE_KEYS.lancamentos);
    const item = lista.find((l) => l.id === id);

    if (!item) {
      throw new Error('Lançamento não encontrado.');
    }

    if (item.fechamento_id !== null) {
      throw new Error('Não é possível excluir um lançamento de pagamento já fechado.');
    }

    this.salvarStorage(
      STORAGE_KEYS.lancamentos,
      lista.filter((l) => l.id !== id)
    );
  }

  // =========================================================================
  // VALES (ADIANTAMENTOS)
  // =========================================================================

  async getValesAbertos(funcionarioId: string): Promise<Vale[]> {
    return this.lerStorage<Vale>(STORAGE_KEYS.vales)
      .filter((v) => v.funcionario_id === funcionarioId && v.fechamento_id === null)
      .sort((a, b) => b.data.localeCompare(a.data));
  }

  async getValesPorFechamento(fechamentoId: string): Promise<Vale[]> {
    return this.lerStorage<Vale>(STORAGE_KEYS.vales)
      .filter((v) => v.fechamento_id === fechamentoId)
      .sort((a, b) => b.data.localeCompare(a.data));
  }

  async adicionarVale(dados: {
    funcionario_id: string;
    data: string;
    valor: number;
    descricao: string;
  }): Promise<Vale> {
    const funcionario = await this.getFuncionarioById(dados.funcionario_id);
    if (!funcionario) {
      throw new Error('Funcionário não encontrado.');
    }

    const data = this.validarDataISO(dados.data);
    const valor = this.validarNumeroPositivo(dados.valor, 'Valor do vale');
    const descricao = this.limparTexto(dados.descricao, 120) || 'Vale';

    const novo: Vale = {
      id: this.gerarId(),
      funcionario_id: funcionario.id,
      data,
      valor,
      descricao,
      fechamento_id: null,
    };

    const lista = this.lerStorage<Vale>(STORAGE_KEYS.vales);
    lista.push(novo);
    this.salvarStorage(STORAGE_KEYS.vales, lista);
    return { ...novo };
  }

  async excluirVale(id: string): Promise<void> {
    const lista = this.lerStorage<Vale>(STORAGE_KEYS.vales);
    const item = lista.find((v) => v.id === id);

    if (!item) {
      throw new Error('Vale não encontrado.');
    }

    if (item.fechamento_id !== null) {
      throw new Error('Não é possível excluir um vale de pagamento já fechado.');
    }

    this.salvarStorage(
      STORAGE_KEYS.vales,
      lista.filter((v) => v.id !== id)
    );
  }

  // =========================================================================
  // RESUMOS E FECHAMENTO DE PAGAMENTO (IMUTÁVEL)
  // =========================================================================

  async getResumoFuncionario(
    funcionarioId: string
  ): Promise<ResumoFuncionario | null> {
    const funcionario = await this.getFuncionarioById(funcionarioId);
    if (!funcionario) {
      return null;
    }

    const lancamentos = await this.getLancamentosAbertos(funcionarioId);
    const vales = await this.getValesAbertos(funcionarioId);

    return this.montarResumo(funcionario, lancamentos, vales);
  }

  async getResumosFuncionarios(): Promise<ResumoFuncionario[]> {
    const funcionarios = await this.getFuncionarios();
    const todosLancamentos = this.lerStorage<LancamentoTrabalho>(
      STORAGE_KEYS.lancamentos
    ).filter((l) => l.fechamento_id === null);
    const todosVales = this.lerStorage<Vale>(STORAGE_KEYS.vales).filter(
      (v) => v.fechamento_id === null
    );

    return funcionarios.map((funcionario) => {
      const lancamentos = todosLancamentos.filter(
        (l) => l.funcionario_id === funcionario.id
      );
      const vales = todosVales.filter((v) => v.funcionario_id === funcionario.id);
      return this.montarResumo(funcionario, lancamentos, vales);
    });
  }

  async fecharPagamento(
    funcionarioId: string,
    observacao?: string
  ): Promise<FechamentoPagamento> {
    const funcionario = await this.getFuncionarioById(funcionarioId);
    if (!funcionario) {
      throw new Error('Funcionário não encontrado.');
    }

    const todosLancamentos = this.lerStorage<LancamentoTrabalho>(
      STORAGE_KEYS.lancamentos
    );
    const todosVales = this.lerStorage<Vale>(STORAGE_KEYS.vales);

    const lancamentosAbertos = todosLancamentos.filter(
      (l) => l.funcionario_id === funcionarioId && l.fechamento_id === null
    );
    const valesAbertos = todosVales.filter(
      (v) => v.funcionario_id === funcionarioId && v.fechamento_id === null
    );

    if (lancamentosAbertos.length === 0 && valesAbertos.length === 0) {
      throw new Error('Não há diárias, horas ou vales em aberto para fechar.');
    }

    const resumo = this.montarResumo(funcionario, lancamentosAbertos, valesAbertos);

    const fechamento: FechamentoPagamento = {
      id: this.gerarId(),
      funcionario_id: funcionario.id,
      funcionario_nome: funcionario.nome,
      funcionario_funcao: funcionario.funcao,
      data_fechamento: new Date().toISOString(),
      total_dias: resumo.total_dias_abertos,
      total_minutos: resumo.total_minutos_abertos,
      valor_bruto: resumo.valor_bruto_aberto,
      total_vales: resumo.total_vales_abertos,
      valor_liquido: resumo.valor_liquido_aberto,
      observacao: this.limparTexto(observacao ?? '', 200) || undefined,
    };

    const lancamentosAtualizados = todosLancamentos.map((l) =>
      l.funcionario_id === funcionarioId && l.fechamento_id === null
        ? { ...l, fechamento_id: fechamento.id }
        : l
    );

    const valesAtualizados = todosVales.map((v) =>
      v.funcionario_id === funcionarioId && v.fechamento_id === null
        ? { ...v, fechamento_id: fechamento.id }
        : v
    );

    const fechamentos = this.lerStorage<FechamentoPagamento>(
      STORAGE_KEYS.fechamentos
    );
    fechamentos.push(fechamento);

    this.salvarStorage(STORAGE_KEYS.fechamentos, fechamentos);
    this.salvarStorage(STORAGE_KEYS.lancamentos, lancamentosAtualizados);
    this.salvarStorage(STORAGE_KEYS.vales, valesAtualizados);

    return { ...fechamento };
  }

  async getHistoricoFechamentos(): Promise<FechamentoPagamento[]> {
    return this.lerStorage<FechamentoPagamento>(STORAGE_KEYS.fechamentos).sort(
      (a, b) => b.data_fechamento.localeCompare(a.data_fechamento)
    );
  }

  // =========================================================================
  // FORMATAÇÃO E UTILITÁRIOS
  // =========================================================================

  hojeISO(): string {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const dia = String(agora.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  formatarMoeda(valor: number): string {
    const seguro = Number.isFinite(valor) ? valor : 0;
    return seguro.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  }

  formatarHoras(minutos: number): string {
    const total = Math.max(0, Math.round(minutos || 0));
    const h = Math.floor(total / 60);
    const m = total % 60;

    if (h === 0) return `${m}min`;
    if (m === 0) return `${h}h`;
    return `${h}h ${String(m).padStart(2, '0')}min`;
  }

  formatarDias(dias: number): string {
    const seguro = this.arredondar(dias || 0);
    if (seguro === 1) return '1 dia';
    return `${String(seguro).replace('.', ',')} dias`;
  }

  // =========================================================================
  // CAMADA INTERNA DE SEGURANÇA, VALIDAÇÃO E PERSISTÊNCIA
  // =========================================================================

  private montarResumo(
    funcionario: Funcionario,
    lancamentos: LancamentoTrabalho[],
    vales: Vale[]
  ): ResumoFuncionario {
    const totalDias = this.arredondar(
      lancamentos.reduce((acc, item) => acc + item.dias, 0)
    );
    const totalMinutos = lancamentos.reduce((acc, item) => acc + item.minutos, 0);
    const valorBruto = this.arredondar(
      lancamentos.reduce((acc, item) => acc + item.valor_total, 0)
    );
    const totalVales = this.arredondar(
      vales.reduce((acc, item) => acc + item.valor, 0)
    );
    const valorLiquido = this.arredondar(valorBruto - totalVales);

    return {
      funcionario: { ...funcionario },
      total_dias_abertos: totalDias,
      total_minutos_abertos: totalMinutos,
      valor_bruto_aberto: valorBruto,
      total_vales_abertos: totalVales,
      valor_liquido_aberto: valorLiquido,
    };
  }

  private arredondar(valor: number): number {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
  }

  private limparTexto(texto: string, limite: number): string {
    return (texto ?? '').trim().replace(/\s+/g, ' ').slice(0, limite);
  }

  private validarNumeroNaoNegativo(valor: number, campo: string): number {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero < 0) {
      throw new Error(`${campo} inválido.`);
    }
    return this.arredondar(numero);
  }

  private validarNumeroPositivo(valor: number, campo: string): number {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0) {
      throw new Error(`${campo} deve ser maior que zero.`);
    }
    return this.arredondar(numero);
  }

  private validarDataISO(data: string): string {
    const limpa = (data ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(limpa)) {
      throw new Error('Data inválida. Use o formato AAAA-MM-DD.');
    }

    const [ano, mes, dia] = limpa.split('-').map(Number);
    const teste = new Date(ano, mes - 1, dia);
    if (
      teste.getFullYear() !== ano ||
      teste.getMonth() !== mes - 1 ||
      teste.getDate() !== dia
    ) {
      throw new Error('Data inexistente no calendário.');
    }

    return limpa;
  }

  private gerarId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  private lerStorage<T>(chave: string): T[] {
    try {
      const bruto = localStorage.getItem(chave);
      if (!bruto) return [];
      const convertido: unknown = JSON.parse(bruto);
      return Array.isArray(convertido) ? (convertido as T[]) : [];
    } catch {
      return [];
    }
  }

  private salvarStorage<T>(chave: string, dados: T[]): void {
    try {
      localStorage.setItem(chave, JSON.stringify(dados));
    } catch {
      throw new Error(
        'Não foi possível salvar os dados no aparelho. Verifique o espaço disponível.'
      );
    }
  }
}