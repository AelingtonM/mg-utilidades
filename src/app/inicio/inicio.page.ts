import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  cashOutline,
  chevronForwardOutline,
  closeOutline,
  peopleOutline,
  receiptOutline,
  statsChartOutline,
} from 'ionicons/icons';
import { ControleService } from '../services/controle.service';

interface ValeAbertoDetalhe {
  id: string;
  funcionario_nome: string;
  data: string;
  descricao: string;
  valor: number;
}

@Component({
  selector: 'app-inicio',
  templateUrl: 'inicio.page.html',
  styleUrls: ['inicio.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonCard,
    IonButton,
    IonButtons,
    IonIcon,
    IonModal,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
  ],
})
export class InicioPage implements OnInit {
  private controleService = inject(ControleService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  totalLiquidoAberto = 0;
  totalFuncionarios = 0;
  funcionariosComPendencia = 0;

  valesAbertos: ValeAbertoDetalhe[] = [];
  totalValesAbertos = 0;

  modalResumoAberto = false;
  telaResumo: 'geral' | 'vales' = 'geral';

  constructor() {
    addIcons({
      arrowBackOutline,
      cashOutline,
      chevronForwardOutline,
      closeOutline,
      peopleOutline,
      receiptOutline,
      statsChartOutline,
    });
  }

  async ngOnInit() {
    await this.carregarResumo();
  }

  async ionViewWillEnter() {
    await this.carregarResumo();
  }

  async carregarResumo() {
    const resumos = await this.controleService.getResumosFuncionarios();

    this.totalFuncionarios = resumos.length;
    this.funcionariosComPendencia = resumos.filter(
      (r) =>
        r.total_dias_abertos > 0 ||
        r.total_minutos_abertos > 0 ||
        r.total_vales_abertos > 0
    ).length;

    const somaLiquido = resumos.reduce(
      (acc, r) => acc + r.valor_liquido_aberto,
      0
    );
    const somaVales = resumos.reduce(
      (acc, r) => acc + r.total_vales_abertos,
      0
    );

    this.totalLiquidoAberto =
      Math.round((somaLiquido + Number.EPSILON) * 100) / 100;
    this.totalValesAbertos =
      Math.round((somaVales + Number.EPSILON) * 100) / 100;

    const comVales = resumos.filter((r) => r.total_vales_abertos > 0);
    const listas = await Promise.all(
      comVales.map(async (r) => {
        const vales = await this.controleService.getValesAbertos(
          r.funcionario.id
        );
        return vales.map((v) => ({
          id: v.id,
          funcionario_nome: r.funcionario.nome,
          data: v.data,
          descricao: v.descricao,
          valor: v.valor,
        }));
      })
    );

    this.valesAbertos = listas
      .flat()
      .sort((a, b) => b.data.localeCompare(a.data));

    this.cdr.detectChanges();
  }

  async abrirModalResumo() {
    await this.carregarResumo();
    this.telaResumo = 'geral';
    this.modalResumoAberto = true;
    this.cdr.detectChanges();
  }

  fecharModalResumo() {
    this.modalResumoAberto = false;
    this.telaResumo = 'geral';
    this.cdr.detectChanges();
  }

  abrirVales() {
    this.telaResumo = 'vales';
    this.cdr.detectChanges();
  }

  voltarParaResumo() {
    this.telaResumo = 'geral';
    this.cdr.detectChanges();
  }

  async irPara(rota: string) {
    if (this.modalResumoAberto) {
      this.modalResumoAberto = false;
      this.telaResumo = 'geral';
      this.cdr.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    await this.router.navigateByUrl(rota);
  }

  formatarMoeda(valor: number): string {
    return this.controleService.formatarMoeda(valor);
  }

  formatarData(dataISO: string): string {
    const partes = (dataISO ?? '').split('-');
    if (partes.length !== 3) return dataISO;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
}