/* Tour de introdução do painel administrativo. */
(function () {
  const GRUPO = 'dashboard-admin-v1';
  const CHAVE_CONCLUIDO = 'tour-dashboard-admin-concluido';

  function iniciarQuandoPronto() {
    if (!window.tourguide || !document.getElementById('tour-dashboard-titulo')) return;

    const tour = new window.tourguide.TourGuideClient({
      steps: [
        {
          title: 'Bem-vindo ao painel',
          content: 'Aqui você acompanha os principais dados da escola e acessa os módulos de gestão.',
          target: '#tour-dashboard-titulo',
          order: 1,
          group: GRUPO
        },
        {
          title: 'Nova matrícula',
          content: 'Use este atalho para iniciar o cadastro de um aluno em uma turma.',
          target: '#tour-nova-matricula',
          order: 2,
          group: GRUPO
        },
        {
          title: 'Relatórios',
          content: 'Aqui você encontra relatórios para acompanhar a escola e apoiar suas decisões.',
          target: '#tour-menu-relatorios',
          order: 3,
          group: GRUPO
        },
        {
          title: 'Usuarios',
          content: 'Aqui você tem acesso aos usuarios cadastrados no sistema.',
          target: '#tour-usuarios',
          order: 4,
          group: GRUPO
        },
        {
          title: 'Gestão acadêmica',
          content: 'Cadastre e organize alunos, professores, cursos, turmas e matrículas nesta área.',
          target: '#tour-modulo-academico',
          order: 5,
          group: GRUPO
        },
        {
          title: 'Ensino e organização',
          content: 'Nesta área você organiza os cursos, registra o conteúdo e a frequência no Diário de Aulas, acompanha o desempenho dos alunos e acessa relatórios acadêmicos.',
          target: '#tour-modulo-ensino-organizacao',
          order: 6,
          group: GRUPO
        },
        {
          title: 'Financeiro',
          content: 'Acompanhe mensalidades, materiais e os relatórios financeiros da escola.',
          target: '#tour-modulo-financeiro',
          order: 7,
          group: GRUPO
        },

      ],
      dialogClass: 'sem-tour-dialog',
      backdropClass: 'sem-tour-backdrop',
      backdropColor: 'rgba(23, 77, 72, 0.72)',
      targetPadding: 10,
      nextLabel: 'Próximo',
      prevLabel: 'Voltar',
      finishLabel: 'Concluir',
      showStepProgress: true,
      showStepDots: true,
      completeOnFinish: true,
      exitOnEscape: true,
      autoScroll: true,
      autoScrollSmooth: true
    });

    const iniciar = () => tour.start(GRUPO);
    const reiniciar = document.getElementById('reiniciar-tour-admin');

    tour.onFinish(() => {
      localStorage.setItem(CHAVE_CONCLUIDO, 'true');
    });

    reiniciar?.addEventListener('click', () => {
      localStorage.removeItem(CHAVE_CONCLUIDO);
      tour.deleteFinishedTour(GRUPO);
      iniciar();
    });

    if (!localStorage.getItem(CHAVE_CONCLUIDO) && !tour.isFinished(GRUPO)) {
      window.setTimeout(iniciar, 500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarQuandoPronto);
  } else {
    iniciarQuandoPronto();
  }
})();
