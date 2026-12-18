import { Routes } from '@angular/router';
import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'inicio',
        loadComponent: () =>
          import('../inicio/inicio.page').then((m) => m.InicioPage),
      },
      {
        path: 'funcionarios',
        loadComponent: () =>
          import('../funcionarios/funcionarios.page').then(
            (m) => m.FuncionariosPage
          ),
      },
      {
        path: 'historico',
        loadComponent: () =>
          import('../historico/historico.page').then((m) => m.HistoricoPage),
      },
      {
        path: '',
        redirectTo: '/tabs/inicio',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/inicio',
    pathMatch: 'full',
  },
];