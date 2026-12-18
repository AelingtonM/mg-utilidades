import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  calendarOutline,
  cashOutline,
  checkmarkCircleOutline,
  closeOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import {
  LancamentoTrabalho,
  ResumoFuncionario,
  TipoLancamento,
  Vale,
} from '../controle.models';
import { ControleService } from '../services/controle.service';

@Component({
  selector: 'app-funcionario-detalhe',
  templateUrl: 'funcionario-detalhe.page.html',
  styleUrls: ['funcionario-detalhe.page.scss'],
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonButton,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonModal,
    IonInput,
    IonSegment,
    IonSegmentButton,
  ],
})
export class FuncionarioDetalhePage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private controleService = inject(ControleService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  funcionarioId = '';
  resumo: ResumoFuncionario | null = null;
  lancamentos: LancamentoTrabalho[] = [];
  vales: Vale[] = [];

  salvando = false;

  // Modal de diária / horas
  modalTrabalhoAberto = false;
  tipoTrabalho: TipoLancamento = 'diaria';
  dataTrabalho = '';
  dias = '1';
  horas = '';
  minutos = '';
  obsTrabalho = '';

  // Modal de vale
  modalValeAberto = false;
  dataVale = '';
  valorVale = '';
  descricaoVale = '';

  constructor() {
    addIcons({
      addOutline,
      calendarOutline,
      cashOutline,
      checkmarkCircleOutline,
      closeOutline,
      timeOutline,
      trashOutline,
    });
  }

  async ngOnInit() {
    await this.inicializar();
  }

  async ionViewWillEnter() {
    await this.inicializar();
  }

  private async inicializar() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      await this.router.navigateByUrl('/tabs/funcionarios');
      return;
    }

    this.funcionarioId = id;
    await this.carregarDados();
  }

  async carregarDados() {
    const resumo = await this.controleService.getResumoFuncionario(
      this.funcionarioId
    );

    if (!resumo) {
      await this.mostrarAviso('Funcionário não encontrado.', 'danger');
      await this.router.navigateByUrl('/tabs/funcionarios');
      return;
    }

    this.resumo = resumo;
    this.lancamentos = await this.controleService.getLancamentosAbertos(
      this.funcionarioId
    );
    this.vales = await this.controleService.getValesAbertos(this.funcionarioId);
    this.cdr.detectChanges();
  }

  get permiteDiaria(): boolean {
    return (this.resumo?.funcionario.valor_diaria ?? 0) > 0;
  }

  get permiteHora(): boolean {
    return (this.resumo?.funcionario.valor_hora ?? 0) > 0;
  }

  get temPendencias(): boolean {
    return this.lancamentos.length > 0 || this.vales.length > 0;
  }

  abrirModalTrabalho() {
    this.tipoTrabalho = this.permiteDiaria ? 'diaria' : 'hora';
    this.dataTrabalho = this.controleService.hojeISO();
    this.dias = '1';
    this.horas = '';
    this.minutos = '';
    this.obsTrabalho = '';
    this.modalTrabalhoAberto = true;
  }

  fecharModalTrabalho() {
    this.modalTrabalhoAberto = false;
  }

  definirDias(valor: string) {
    this.dias = valor;
  }

  async salvarTrabalho() {
    if (this.salvando) return;
    this.salvando = true;

    try {
      if (this.tipoTrabalho === 'diaria') {
        await this.controleService.adicionarDiaria({
          funcionario_id: this.funcionarioId,
          data: this.dataTrabalho,
          dias: this.converterValor(this.dias),
          observacao: this.obsTrabalho,
        });
      } else {
        const h = this.converterInteiro(this.horas);
        const m = this.converterInteiro(this.minutos);

        if (h === null || m === null || h < 0 || m < 0 || m >= 60) {
          throw new Error('Informe horas inteiras e minutos entre 0 e 59.');
        }

        await this.controleService.adicionarHoras({
          funcionario_id: this.funcionarioId,
          data: this.dataTrabalho,
          minutos: h * 60 + m,
          observacao: this.obsTrabalho,
        });
      }

      this.fecharModalTrabalho();
      await this.carregarDados();
      await this.mostrarAviso('Lançamento registrado.', 'success');
    } catch (erro: unknown) {
      const msg =
        erro instanceof Error ? erro.message : 'Erro ao registrar lançamento.';
      await this.mostrarAviso(msg, 'danger');
    } finally {
      this.salvando = false;
      this.cdr.detectChanges();
    }
  }

  async confirmarExcluirLancamento(item: LancamentoTrabalho) {
    const alerta = await this.alertCtrl.create({
      header: 'Excluir lançamento?',
      message: `Remover o lançamento de ${this.formatarData(item.data)} (${this.formatarMoeda(item.valor_total)})?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: async () => {
            try {
              await this.controleService.excluirLancamento(item.id);
              await this.carregarDados();
              await this.mostrarAviso('Lançamento removido.', 'medium');
            } catch (erro: unknown) {
              const msg =
                erro instanceof Error
                  ? erro.message
                  : 'Erro ao excluir lançamento.';
              await this.mostrarAviso(msg, 'danger');
            }
          },
        },
      ],
    });

    await alerta.present();
  }

  abrirModalVale() {
    this.dataVale = this.controleService.hojeISO();
    this.valorVale = '';
    this.descricaoVale = '';
    this.modalValeAberto = true;
  }

  fecharModalVale() {
    this.modalValeAberto = false;
  }

  async salvarVale() {
    if (this.salvando) return;
    this.salvando = true;

    try {
      await this.controleService.adicionarVale({
        funcionario_id: this.funcionarioId,
        data: this.dataVale,
        valor: this.converterValor(this.valorVale),
        descricao: this.descricaoVale,
      });

      this.fecharModalVale();
      await this.carregarDados();
      await this.mostrarAviso('Vale registrado.', 'success');
    } catch (erro: unknown) {
      const msg =
        erro instanceof Error ? erro.message : 'Erro ao registrar vale.';
      await this.mostrarAviso(msg, 'danger');
    } finally {
      this.salvando = false;
      this.cdr.detectChanges();
    }
  }

  async confirmarExcluirVale(vale: Vale) {
    const alerta = await this.alertCtrl.create({
      header: 'Excluir vale?',
      message: `Remover o vale de ${this.formatarMoeda(vale.valor)} (${this.formatarData(vale.data)})?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: async () => {
            try {
              await this.controleService.excluirVale(vale.id);
              await this.carregarDados();
              await this.mostrarAviso('Vale removido.', 'medium');
            } catch (erro: unknown) {
              const msg =
                erro instanceof Error ? erro.message : 'Erro ao excluir vale.';
              await this.mostrarAviso(msg, 'danger');
            }
          },
        },
      ],
    });

    await alerta.present();
  }

  async confirmarFechamento() {
    if (!this.resumo) return;

    const alerta = await this.alertCtrl.create({
      header: 'Fechar pagamento?',
      message:
        `Bruto: ${this.formatarMoeda(this.resumo.valor_bruto_aberto)}\n` +
        `Vales: -${this.formatarMoeda(this.resumo.total_vales_abertos)}\n` +
        `Líquido a pagar: ${this.formatarMoeda(this.resumo.valor_liquido_aberto)}\n\n` +
        `O comprovante será salvo no Histórico.`,
      inputs: [
        {
          name: 'observacao',
          type: 'text',
          placeholder: 'Obs.: Pix, Dinheiro (opcional)',
        },
      ],
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel',
          cssClass: 'btn-alerta-cancelar',
        },
        {
          text: 'Confirmar',
          cssClass: 'btn-alerta-confirmar',
          handler: async (dados) => {
            await this.executarFechamento(dados?.observacao);
          },
        },
      ],
    });

    await alerta.present();
  }

  private async executarFechamento(observacao?: string) {
    if (this.salvando) return;
    this.salvando = true;

    try {
      await this.controleService.fecharPagamento(this.funcionarioId, observacao);
      await this.carregarDados();
      await this.mostrarAviso(
        'Pagamento fechado e salvo no Histórico!',
        'success'
      );
    } catch (erro: unknown) {
      const msg =
        erro instanceof Error ? erro.message : 'Erro ao fechar pagamento.';
      await this.mostrarAviso(msg, 'danger');
    } finally {
      this.salvando = false;
      this.cdr.detectChanges();
    }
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

  formatarData(dataISO: string): string {
    const partes = (dataISO ?? '').split('-');
    if (partes.length !== 3) return dataISO;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  private converterValor(valor: string | number | null | undefined): number {
    if (valor === null || valor === undefined || String(valor).trim() === '') {
      return 0;
    }
    return Number(String(valor).trim().replace(',', '.'));
  }

  private converterInteiro(
    valor: string | number | null | undefined
  ): number | null {
    const texto = String(valor ?? '').trim();
    if (texto === '') return 0;
    if (!/^\d+$/.test(texto)) return null;
    return Number(texto);
  }

  private async mostrarAviso(
    mensagem: string,
    cor: 'success' | 'danger' | 'medium'
  ) {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2500,
      position: 'bottom',
      color: cor,
    });
    await toast.present();
  }
}