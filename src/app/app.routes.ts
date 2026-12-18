import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./tabs/tabs.routes').then((m) => m.routes),
  },
  {
    path: 'funcionario/:id',
    loadComponent: () =>
      import('./funcionario-detalhe/funcionario-detalhe.page').then(
        (m) => m.FuncionarioDetalhePage
      ),
  },
];