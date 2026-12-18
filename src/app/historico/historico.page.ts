import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  cashOutline,
  closeOutline,
  copyOutline,
  receiptOutline,
  timeOutline,
} from 'ionicons/icons';
import {
  FechamentoPagamento,
  LancamentoTrabalho,
  Vale,
} from '../controle.models';
import { ControleService } from '../services/controle.service';

@Component({
  selector: 'app-historico',
  templateUrl: 'historico.page.html',
  styleUrls: ['historico.page.scss'],
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonIcon,
    IonModal,
    IonButtons,
    IonButton,
    IonSelect,
    IonSelectOption,
  ],
})
export class HistoricoPage implements OnInit {
  private controleService = inject(ControleService);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  fechamentos: FechamentoPagamento[] = [];
  filtroFuncionario = 'todos';

  modalAberto = false;
  selecionado: FechamentoPagamento | null = null;
  lancamentosComprovante: LancamentoTrabalho[] = [];
  valesComprovante: Vale[] = [];

  constructor() {
    addIcons({
      calendarOutline,
      cashOutline,
      closeOutline,
      copyOutline,
      receiptOutline,
      timeOutline,
    });
  }

  async ngOnInit() {
    await this.carregarHistorico();
  }

  async ionViewWillEnter() {
    await this.carregarHistorico();
  }

  async carregarHistorico() {
    this.fechamentos = await this.controleService.getHistoricoFechamentos();

    if (
      this.filtroFuncionario !== 'todos' &&
      !this.nomesFuncionarios.includes(this.filtroFuncionario)
    ) {
      this.filtroFuncionario = 'todos';
    }

    this.cdr.detectChanges();
  }

  get nomesFuncionarios(): string[] {
    const nomes = this.fechamentos
      .map((item) => item.funcionario_nome)
      .filter((nome): nome is string => Boolean(nome));

    return Array.from(new Set(nomes)).sort((a, b) =>
      a.localeCompare(b, 'pt-BR')
    );
  }

  get fechamentosFiltrados(): FechamentoPagamento[] {
    if (this.filtroFuncionario === 'todos') {
      return this.fechamentos;
    }

    return this.fechamentos.filter(
      (item) => item.funcionario_nome === this.filtroFuncionario
    );
  }

  limparFiltro() {
    this.filtroFuncionario = 'todos';
  }

  async abrirComprovante(fechamento: FechamentoPagamento) {
    this.selecionado = fechamento;
    this.lancamentosComprovante =
      await this.controleService.getLancamentosPorFechamento(fechamento.id);
    this.valesComprovante = await this.controleService.getValesPorFechamento(
      fechamento.id
    );
    this.modalAberto = true;
    this.cdr.detectChanges();
  }

  fecharComprovante() {
    this.modalAberto = false;
    this.selecionado = null;
    this.lancamentosComprovante = [];
    this.valesComprovante = [];
  }

  async copiarResumo() {
    if (!this.selecionado) return;

    const f = this.selecionado;
    const linhas: string[] = [
      `*Comprovante de Pagamento — MG Utilidades*`,
      `Funcionário: ${f.funcionario_nome}${f.funcionario_funcao ? ` (${f.funcionario_funcao})` : ''}`,
      `Data: ${this.formatarDataHora(f.data_fechamento)}`,
      '',
    ];

    if (f.total_dias > 0) {
      linhas.push(`Diárias: ${this.formatarDias(f.total_dias)}`);
    }
    if (f.total_minutos > 0) {
      linhas.push(`Horas: ${this.formatarHoras(f.total_minutos)}`);
    }

    linhas.push(`Bruto: ${this.formatarMoeda(f.valor_bruto)}`);
    linhas.push(`Vales: -${this.formatarMoeda(f.total_vales)}`);
    linhas.push(`*Líquido pago: ${this.formatarMoeda(f.valor_liquido)}*`);

    if (f.observacao) {
      linhas.push(`Obs.: ${f.observacao}`);
    }

    const texto = linhas.join('\n');

    try {
      await navigator.clipboard.writeText(texto);
      await this.mostrarAviso(
        'Resumo copiado para a área de transferência!',
        'success'
      );
    } catch {
      await this.mostrarAviso(
        'Não foi possível copiar automaticamente.',
        'danger'
      );
    }
  }

  resumoPeriodo(item: FechamentoPagamento): string {
    const partes: string[] = [];
    if (item.total_dias > 0) {
      partes.push(this.formatarDias(item.total_dias));
    }
    if (item.total_minutos > 0) {
      partes.push(this.formatarHoras(item.total_minutos));
    }
    if (item.total_vales > 0) {
      partes.push(`Vales -${this.formatarMoeda(item.total_vales)}`);
    }
    return partes.join(' • ');
  }

  descricaoLancamento(item: LancamentoTrabalho): string {
    if (item.tipo === 'diaria') {
      return `${this.controleService.formatarDias(item.dias)} × ${this.formatarMoeda(item.valor_unitario)}`;
    }
    return `${this.controleService.formatarHoras(item.minutos)} × ${this.formatarMoeda(item.valor_unitario)}/h`;
  }

  formatarMoeda(valor: number): string {
    return this.controleService.formatarMoeda(valor);
  }

  formatarDias(dias: number): string {
    return this.controleService.formatarDias(dias);
  }

  formatarHoras(minutos: number): string {
    return this.controleService.formatarHoras(minutos);
  }

  formatarDataISO(dataISO: string): string {
    const partes = (dataISO ?? '').split('-');
    if (partes.length !== 3) return dataISO;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  formatarDataHora(isoString: string): string {
    const data = new Date(isoString);
    if (Number.isNaN(data.getTime())) return isoString;

    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();
    const hora = String(data.getHours()).padStart(2, '0');
    const min = String(data.getMinutes()).padStart(2, '0');

    return `${dia}/${mes}/${ano} às ${hora}:${min}`;
  }

  private async mostrarAviso(mensagem: string, cor: 'success' | 'danger') {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2500,
      position: 'bottom',
      color: cor,
    });
    await toast.present();
  }
}