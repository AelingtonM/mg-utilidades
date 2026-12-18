import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AlertController,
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
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  closeOutline,
  createOutline,
  personOutline,
  trashOutline,
} from 'ionicons/icons';
import { Funcionario, ResumoFuncionario } from '../controle.models';
import { ControleService } from '../services/controle.service';

@Component({
  selector: 'app-funcionarios',
  templateUrl: 'funcionarios.page.html',
  styleUrls: ['funcionarios.page.scss'],
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonModal,
    IonInput,
    IonSelect,
    IonSelectOption,
  ],
})
export class FuncionariosPage implements OnInit {
  private controleService = inject(ControleService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  resumos: ResumoFuncionario[] = [];
  busca = '';
  filtroStatus: 'todos' | 'pendentes' | 'zerados' = 'todos';

  modalAberto = false;
  salvando = false;
  editandoId: string | null = null;

  nome = '';
  funcao = '';
  valorDiaria = '';
  valorHora = '';

  constructor() {
    addIcons({
      addOutline,
      closeOutline,
      createOutline,
      personOutline,
      trashOutline,
    });
  }

  async ngOnInit() {
    await this.carregarLista();
  }

  async ionViewWillEnter() {
    await this.carregarLista();
  }

  async carregarLista() {
    this.resumos = await this.controleService.getResumosFuncionarios();
    this.cdr.detectChanges();
  }

  get resumosFiltrados(): ResumoFuncionario[] {
    const termo = this.busca.trim().toLowerCase();

    return this.resumos.filter((item) => {
      const correspondeBusca =
        !termo ||
        item.funcionario.nome.toLowerCase().includes(termo) ||
        (item.funcionario.funcao ?? '').toLowerCase().includes(termo);

      const temPendencia = this.temPendenciaAberta(item);
      const correspondeStatus =
        this.filtroStatus === 'todos' ||
        (this.filtroStatus === 'pendentes' && temPendencia) ||
        (this.filtroStatus === 'zerados' && !temPendencia);

      return correspondeBusca && correspondeStatus;
    });
  }

  limparFiltros() {
    this.busca = '';
    this.filtroStatus = 'todos';
  }

  abrirModalNovo() {
    this.editandoId = null;
    this.nome = '';
    this.funcao = '';
    this.valorDiaria = '';
    this.valorHora = '';
    this.modalAberto = true;
  }

  abrirModalEditar(funcionario: Funcionario, evento: Event) {
    evento.stopPropagation();
    this.editandoId = funcionario.id;
    this.nome = funcionario.nome;
    this.funcao = funcionario.funcao;
    this.valorDiaria =
      funcionario.valor_diaria > 0 ? String(funcionario.valor_diaria) : '';
    this.valorHora =
      funcionario.valor_hora > 0 ? String(funcionario.valor_hora) : '';
    this.modalAberto = true;
  }

  fecharModal() {
    this.modalAberto = false;
  }

  async salvar() {
    if (this.salvando) return;
    this.salvando = true;

    try {
      await this.controleService.salvarFuncionario({
        id: this.editandoId ?? undefined,
        nome: this.nome,
        funcao: this.funcao,
        valor_diaria: this.converterValor(this.valorDiaria),
        valor_hora: this.converterValor(this.valorHora),
      });

      this.fecharModal();
      await this.carregarLista();
      await this.mostrarAviso(
        this.editandoId
          ? 'Funcionário atualizado com sucesso.'
          : 'Funcionário cadastrado com sucesso.',
        'success'
      );
    } catch (erro: unknown) {
      const mensagem =
        erro instanceof Error ? erro.message : 'Erro ao salvar funcionário.';
      await this.mostrarAviso(mensagem, 'danger');
    } finally {
      this.salvando = false;
      this.cdr.detectChanges();
    }
  }

  async confirmarExclusao(funcionario: Funcionario, evento: Event) {
    evento.stopPropagation();

    const alerta = await this.alertCtrl.create({
      header: 'Excluir funcionário?',
      message: `Deseja remover ${funcionario.nome}? Pagamentos já fechados continuam salvos no Histórico.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: async () => {
            try {
              await this.controleService.excluirFuncionario(funcionario.id);
              await this.carregarLista();
              await this.mostrarAviso('Funcionário removido.', 'medium');
            } catch (erro: unknown) {
              const mensagem =
                erro instanceof Error
                  ? erro.message
                  : 'Erro ao excluir funcionário.';
              await this.mostrarAviso(mensagem, 'danger');
            }
          },
        },
      ],
    });

    await alerta.present();
  }

  async abrirDetalhes(funcionario: Funcionario) {
    await this.router.navigate(['/funcionario', funcionario.id]);
  }

  temPendenciaAberta(item: ResumoFuncionario): boolean {
    return (
      item.total_dias_abertos > 0 ||
      item.total_minutos_abertos > 0 ||
      item.total_vales_abertos > 0
    );
  }

  resumoValores(funcionario: Funcionario): string {
    const partes: string[] = [];
    if (funcionario.valor_diaria > 0) {
      partes.push(
        `Diária ${this.controleService.formatarMoeda(funcionario.valor_diaria)}`
      );
    }
    if (funcionario.valor_hora > 0) {
      partes.push(
        `Hora ${this.controleService.formatarMoeda(funcionario.valor_hora)}`
      );
    }
    return partes.join(' • ');
  }

  resumoAberto(item: ResumoFuncionario): string {
    const partes: string[] = [];
    if (item.total_dias_abertos > 0) {
      partes.push(this.controleService.formatarDias(item.total_dias_abertos));
    }
    if (item.total_minutos_abertos > 0) {
      partes.push(
        this.controleService.formatarHoras(item.total_minutos_abertos)
      );
    }
    if (item.total_vales_abertos > 0) {
      partes.push(
        `Vales ${this.controleService.formatarMoeda(item.total_vales_abertos)}`
      );
    }
    return partes.length > 0 ? partes.join(' • ') : 'Sem lançamentos em aberto';
  }

  formatarMoeda(valor: number): string {
    return this.controleService.formatarMoeda(valor);
  }

  private converterValor(valor: string | number | null | undefined): number {
    if (valor === null || valor === undefined || String(valor).trim() === '') {
      return 0;
    }
    return Number(String(valor).trim().replace(',', '.'));
  }

  private async mostrarAviso(
    mensagem: string,
    cor: 'success' | 'danger' | 'medium' | 'dark'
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