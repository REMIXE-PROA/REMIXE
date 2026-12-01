import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import styles from '../components/css/landingPage.module.css';
import remixAiImg from '../assets/remixAiBanner.gif';
import Header from '../components/header.jsx';
import Footer from '../components/footer.jsx';

function LandingPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();

  const rolarParaSecao = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!hash) return;
    const targetId = hash.replace('#', '');
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  return (
    <div className={styles.LandingPageContainer} style={{ position: 'relative', width: '100%', minHeight: '100vh' }}>
      <div className={styles.headerWrapper}>
        
      </div>

    <section 
      className={styles.heroSection} 
      style={{ backgroundImage: `url(${remixAiImg})` }}
    >

      
      
      {/* Camada escura para garantir a leitura perfeita de todos os textos */}
      <div className={styles.overlay}></div>

      {/* Container principal que fica por cima do fundo */}
      <div className={styles.contentContainer}>
        
        <Header />

        {/* Textos da parte de cima */}
        <div className={styles.topContent}>
          
          <h1 className={styles.title}>
            Transforme Vídeos e Documentos em<br />
            Cursos Corporativos Completos<br />
            com Inteligência Artificial
          </h1>
          
          <p className={styles.subtitle}>
            A plataforma LMS B2B que converte automaticamente aulas longas, palestras e materiais internos em módulos recortados em vídeo, apresentações 16:9, resumos em PDF, documentação, áudio narrado, Tutor IA e quizzes — para todas as áreas da sua empresa.
          </p>
          
          <div className={styles.buttonGroup}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => navigate('/CadastroEmpresa')}
            >
              Começar Agora
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => rolarParaSecao('como-funciona')}
            >
              Conhecer a Plataforma
            </button>
          </div>
        </div>

        {/* Textos da parte de baixo */}
        <div className={styles.bottomContent}>
          <p className={styles.overlaySubtitle}>EMPRESAS ACELERAM O APRENDIZADO COM A REMIXE</p>
        </div>

      </div>
    </section>
    {/* SEÇÃO: A DOR DO MERCADO */}
      <section className={styles.painSection}>
        <div className={styles.painHeader}>
          <h2 className={styles.painTitle}>
            O Custo Invisível dos Treinamentos<br />Tradicionais em Tech
          </h2>
          <p className={styles.painSubtitle}>
            Formatos estáticos e cursos longos geram frustração nos times e investimentos com ROI<br />
            praticamente nulo para o RH e Diretorias de Tecnologia.
          </p>
        </div>

        <div className={styles.cardsGrid}>
          {/* Card 1 */}
          <div className={styles.card}>
            <div className={styles.iconRed}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline></svg>
            </div>
            <h3 className={styles.cardHighlightRed}>78% de Evasão</h3>
            <h4 className={styles.cardTitle}>Abandono nos Primeiros 30 Dias</h4>
            <p className={styles.cardText}>
              Colaboradores abandonam plataformas genéricas por tédio, conteúdos prolixos e falta de contextualização com as stacks reais da companhia.
            </p>
          </div>

          {/* Card 2 */}
          <div className={styles.card}>
            <div className={styles.iconOrange}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>
            </div>
            <h3 className={styles.cardHighlightOrange}>R$ 4.2M / ano</h3>
            <h4 className={styles.cardTitle}>Desperdício em Licenças</h4>
            <p className={styles.cardText}>
              Custo médio desperdiçado por grandes corporações com contratos anuais de plataformas LMS tradicionais cujos assentos nunca são acessados.
            </p>
          </div>

          {/* Card 3 */}
          <div className={styles.card}>
            <div className={styles.iconRed}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
            </div>
            <h3 className={styles.cardHighlightRed}>92% Inaplicadas</h3>
            <h4 className={styles.cardTitle}>Hard Skills Esquecidas</h4>
            <p className={styles.cardText}>
              Sem prática interativa e personalização de ritmo, o conhecimento técnico evapora antes de ser aplicado em repositórios e projetos críticos.
            </p>
          </div>
        </div>
      </section>
      {/* SEÇÃO: COMO A REMIXE TRANSFORMA */}
      <section id="como-funciona" className={styles.transformSection}>
        <div className={styles.transformHeader}>
          <h2 className={styles.transformTitle}>
            Como a REMIXE Transforma a Educação<br />Corporativa
          </h2>
          <p className={styles.transformSubtitle}>
            Uma esteira multimodal de ponta a ponta que estrutura treinamentos para TI, RH, Comercial, Financeiro e Operações<br />
            no formato ideal de estudo de cada colaborador.
          </p>
        </div>

        <div className={styles.transformGrid}>
          {/* Card 1 */}
          <div className={styles.transformCard}>
            <div className={styles.iconBlue}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            </div>
            <h4 className={styles.transformCardTitle}>1. Transcrição &amp; Divisão Automática em Módulos</h4>
            <p className={styles.transformCardText}>
              Envie um vídeo, PDF, apresentação ou link do YouTube. A IA transcreve a fala, identifica viradas de assunto, filtra pausas e recorta o conteúdo em aulas objetivas e organizadas.
            </p>
          </div>

          {/* Card 2 */}
          <div className={styles.transformCard}>
            <div className={styles.iconGreen}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
            </div>
            <h4 className={styles.transformCardTitle}>2. Geração Multimodal para Cada Aula</h4>
            <p className={styles.transformCardText}>
              Para cada módulo, o motor gera automaticamente o corte de vídeo, apresentação de slides 16:9 em PDF, apostila resumo em PDF, documentação de consulta e resumo narrado em áudio MP3.
            </p>
          </div>

          {/* Card 3 */}
          <div className={styles.transformCard}>
            <div className={styles.iconBlue}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline></svg>
            </div>
            <h4 className={styles.transformCardTitle}>3. Tutor IA Integrado &amp; Quizzes de Fixação</h4>
            <p className={styles.transformCardText}>
              O colaborador tira dúvidas em tempo real com o Tutor IA contextualizado na transcrição da aula e valida o aprendizado com questões dinâmicas e bloqueio pedagógico para revisão.
            </p>
          </div>

          {/* Card 4 */}
          <div className={styles.transformCard}>
            <div className={styles.iconGreen}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11 14 15 10"></polyline></svg>
            </div>
            <h4 className={styles.transformCardTitle}>4. Gestão por Setor &amp; Certificação com QR Code</h4>
            <p className={styles.transformCardText}>
              Direcione cursos por departamento, acompanhe quem está assistindo cada aula em tempo real e emita certificados corporativos em PDF com código e QR Code de validação pública.
            </p>
          </div>
        </div>
      </section>
      {/* SEÇÃO: RESULTADOS COMPROVADOS */}
      <section id="resultados" className={styles.resultsSection}>
        <div className={styles.resultsHeader}>
          <h2 className={styles.resultsTitle}>
            O Retorno Real da Hiper-Personalização
          </h2>
          <p className={styles.resultsSubtitle}>
            Métricas consolidadas de times de engenharia, produto e dados que substituíram plataformas<br />
            legadas pela infraestrutura adaptativa da REMIXE.
          </p>
        </div>

        <div className={styles.metricsGrid}>
          {/* Card 1 */}
          <div className={styles.metricCard}>
            <h3 className={styles.metricValueGreen}>+84%</h3>
            <h4 className={styles.metricTitle}>Retenção de Conhecimento</h4>
            <p className={styles.metricText}>
              Medido após 90 dias em comparação a treinamentos técnicos corporativos tradicionais.
            </p>
          </div>

          {/* Card 2 */}
          <div className={styles.metricCard}>
            <h3 className={styles.metricValueBlue}>3.8x</h3>
            <h4 className={styles.metricTitle}>Mais Engajamento</h4>
            <p className={styles.metricText}>
              Aumento no volume de horas ativas e conclusão consistente de projetos práticos.
            </p>
          </div>

          {/* Card 3 */}
          <div className={styles.metricCard}>
            <h3 className={styles.metricValueGreen}>0%</h3>
            <h4 className={styles.metricTitle}>Evasão Crítica</h4>
            <p className={styles.metricText}>
              Em turmas com intervenção preditiva por IA ativa e reformatação contínua de trilhas.
            </p>
          </div>

          {/* Card 4 */}
          <div className={styles.metricCard}>
            <h3 className={styles.metricValueBlue}>-45%</h3>
            <h4 className={styles.metricTitle}>Tempo de Onboarding</h4>
            <p className={styles.metricText}>
              Aceleração na rampagem de novos colaboradores em todas as áreas de negócio e tecnologia.
            </p>
          </div>
        </div>
      </section>
      {/* SECÇÃO: PLANOS CORPORATIVOS */}
      <section id="planos" className={styles.plansSection}>
        <div className={styles.plansHeader}>
          <h2 className={styles.plansTitle}>
            Planos Escaláveis para Cada Estágio da Sua<br />Empresa
          </h2>
          <p className={styles.plansSubtitle}>
            Flexibilidade total para equipes em crescimento até conglomerados globais de tecnologia.
          </p>
        </div>

        <div className={styles.plansGrid}>
          
          {/* Plano 1: Starter */}
          <div className={styles.planCard}>
            <p className={styles.planPreTitle}>PLANO STARTER</p>
            <h3 className={styles.planName}>PMEs em Crescimento</h3>
            <p className={styles.planDesc}>Ideal para squads que precisam capacitar seus desenvolvedores rapidamente.</p>
            <ul className={styles.planFeatures}>
              <li><span className={styles.checkGreen}>✓</span> Até 100 colaboradores</li>
              <li><span className={styles.checkGreen}>✓</span> Motor de conversão multimodal básica</li>
              <li><span className={styles.checkGreen}>✓</span> Relatórios semanais de conclusão</li>
              <li><span className={styles.checkGreen}>✓</span> Suporte via chat corporativo</li>
            </ul>
            <button
              type="button"
              className={styles.btnPlanOutline}
              onClick={() => navigate('/CadastroEmpresa?plano=STARTER')}
            >
              Começar Teste Gratuito
            </button>
          </div>

          {/* Plano 2: Corporate (Destaque) */}
          <div className={`${styles.planCard} ${styles.planCardHighlighted}`}>
            <div className={styles.popularBadge}>MAIS ESCOLHIDO</div>
            <p className={styles.planPreTitleGreen}>PLANO CORPORATE</p>
            <h3 className={styles.planName}>Médias Empresas</h3>
            <p className={styles.planDesc}>Controle preditivo completo de engajamento e personalização via IA.</p>
            <ul className={styles.planFeatures}>
              <li><span className={styles.checkGreen}>✓</span> Até 1.000 colaboradores</li>
              <li><span className={styles.checkGreen}>✓</span> Trilhas adaptativas completas com IA</li>
              <li><span className={styles.checkGreen}>✓</span> Dashboard preditivo de evasão</li>
              <li><span className={styles.checkGreen}>✓</span> Hospedagem de cursos internos proprietários</li>
              <li><span className={styles.checkGreen}>✓</span> Relatórios avançados para lideranças e RH</li>
            </ul>
            <button
              type="button"
              className={styles.btnPlanSolid}
              onClick={() => navigate('/CadastroEmpresa?plano=CORPORATE')}
            >
              Solicitar Demonstração VIP
            </button>
          </div>

          {/* Plano 3: Enterprise */}
          <div className={styles.planCard}>
            <p className={styles.planPreTitleBlue}>PLANO ENTERPRISE</p>
            <h3 className={styles.planName}>Grandes Corporações</h3>
            <p className={styles.planDesc}>Segurança rigorosa, escala ilimitada e governança customizada.</p>
            <ul className={styles.planFeatures}>
              <li><span className={styles.checkBlue}>✓</span> Colaboradores Ilimitados</li>
              <li><span className={styles.checkBlue}>✓</span> Integração completa RH/LMS via API dedicada</li>
              <li><span className={styles.checkBlue}>✓</span> Customização total White-Label</li>
              <li><span className={styles.checkBlue}>✓</span> IA calibrada com diretrizes internas</li>
              <li><span className={styles.checkBlue}>✓</span> Gerente de sucesso (CSM) & SLA 99.9%</li>
            </ul>
            <button
              type="button"
              className={styles.btnPlanOutline}
              onClick={() => navigate('/CadastroEmpresa?plano=ENTERPRISE')}
            >
              Falar com Especialista Enterprise
            </button>
          </div>

        </div>
      </section>
    <Footer />
    </div>
  );
}

export default LandingPage;