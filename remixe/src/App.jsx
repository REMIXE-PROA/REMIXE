import './App.css';
import { useEffect, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { RotaPrivada, RotaPreLogin } from './components/RotaProtegida.jsx';
import AccessibilityWidget from './components/AccessibilityWidget.jsx';

const LandingPage = lazy(() => import('./pages/landingPage.jsx'));
const Presentation = lazy(() => import('./pages/presentation.jsx'));
const Informacoes = lazy(() => import('./pages/informacoes.jsx'));
const Course = lazy(() => import('./pages/course.jsx'));
const SelecaoCurso = lazy(() => import('./pages/selecaoCurso.jsx'));
const Creator = lazy(() => import('./pages/creator.jsx'));
const ColabLogin = lazy(() => import('./pages/colabLogin.jsx'));
const RegisterCompany = lazy(() => import('./pages/cadastroEmpresa.jsx'));
const CadastroFuncionario = lazy(() => import('./pages/cadastroFuncionario.jsx'));
const MeusCursos = lazy(() => import('./pages/meusCursos.jsx'));
const Biblioteca = lazy(() => import('./pages/biblioteca.jsx'));
const MinhaConta = lazy(() => import('./pages/minhaConta.jsx'));
const RecuperarSenha = lazy(() => import('./pages/recuperarSenha.jsx'));
const ValidarCertificado = lazy(() => import('./pages/validarCertificado.jsx'));
const NotFound = lazy(() => import('./pages/notFound.jsx'));

const NIVEIS_GESTAO = ["GESTOR", "ADMIN", "SUPER_ADMIN"];
const NIVEIS_ADMIN = ["ADMIN", "SUPER_ADMIN"];
const NIVEIS_SUPER_ADMIN = ["SUPER_ADMIN"];

const TITULOS_ROTAS = {
  "/": "REMIXE — Educação Corporativa com IA",
  "/login": "REMIXE — Entrar na Plataforma",
  "/entrar": "REMIXE — Entrar na Plataforma",
  "/cadastrar-empresa": "REMIXE — Cadastrar Empresa",
  "/recuperar-senha": "REMIXE — Recuperar Senha",
  "/catalogo": "REMIXE — Catálogo de Cursos",
  "/biblioteca": "REMIXE — Biblioteca de Conhecimento",
  "/curso": "REMIXE — Detalhes do Curso",
  "/aula": "REMIXE — Sala de Aula",
  "/meus-cursos": "REMIXE — Meu Aprendizado",
  "/minha-conta": "REMIXE — Minha Conta",
  "/gestao": "REMIXE — Painel de Gestão",
  "/estudio-ia": "REMIXE — Estúdio de Cursos com IA",
  "/criar-curso": "REMIXE — Estúdio de Cursos com IA",
  "/equipe": "REMIXE — Gestão de Equipe",
  "/validar-certificado": "REMIXE — Validar Certificado",
};

function AtualizadorTituloRota() {
  const location = useLocation();
  useEffect(() => {
    const caminho = location.pathname.toLowerCase();
    if (caminho.startsWith("/validar-certificado")) {
      document.title = TITULOS_ROTAS["/validar-certificado"];
      return;
    }
    document.title = TITULOS_ROTAS[caminho] || "REMIXE — Educação Corporativa com IA";
  }, [location.pathname]);
  return null;
}

function RedirecionarPreservandoQuery({ para }) {
  const location = useLocation();
  const destino = `${para}${location.search || ""}${location.hash || ""}`;
  return <Navigate to={destino} replace state={location.state} />;
}

function App() {
  return (
    <main>
      <BrowserRouter>
        <AtualizadorTituloRota />
        <Suspense fallback={<div style={{ minHeight: "100vh", backgroundColor: "var(--rx-bg-page, #F8FAFC)" }} />}>
          <Routes>
            {/* Verificação pública de certificado */}
            <Route path="/validar-certificado" element={<ValidarCertificado />} />
            <Route path="/validar-certificado/:codigo" element={<ValidarCertificado />} />

            {/* Rotas exclusivas pré-login (usuário logado é bloqueado e redirecionado) */}
            <Route path="/" element={<RotaPreLogin><LandingPage /></RotaPreLogin>} />
            <Route path="/login" element={<RotaPreLogin><ColabLogin /></RotaPreLogin>} />
            <Route path="/entrar" element={<RotaPreLogin><ColabLogin /></RotaPreLogin>} />
            <Route path="/cadastrar-empresa" element={<RotaPreLogin><RegisterCompany loginOption={false} /></RotaPreLogin>} />
            <Route path="/recuperar-senha" element={<RotaPreLogin><RecuperarSenha /></RotaPreLogin>} />

            {/* Redirecionamentos legados pré-login */}
            <Route path="/Login-collab" element={<RedirecionarPreservandoQuery para="/login" />} />
            <Route path="/Login-gestor" element={<RedirecionarPreservandoQuery para="/login" />} />
            <Route path="/login-empresa" element={<RedirecionarPreservandoQuery para="/login" />} />
            <Route path="/CadastroEmpresa" element={<RedirecionarPreservandoQuery para="/cadastrar-empresa" />} />

            {/* Rotas pós-login padronizadas para colaboradores autenticados */}
            <Route path="/catalogo" element={<RotaPrivada><SelecaoCurso /></RotaPrivada>} />
            <Route path="/biblioteca" element={<RotaPrivada><Biblioteca /></RotaPrivada>} />
            <Route path="/curso" element={<RotaPrivada><Presentation /></RotaPrivada>} />
            <Route path="/aula" element={<RotaPrivada><Course /></RotaPrivada>} />
            <Route path="/meus-cursos" element={<RotaPrivada><MeusCursos /></RotaPrivada>} />
            <Route path="/minha-conta" element={<RotaPrivada><MinhaConta /></RotaPrivada>} />

            {/* Redirecionamentos legados pós-login preservando query string (?id=...) */}
            <Route path="/selecaoCurso" element={<RedirecionarPreservandoQuery para="/catalogo" />} />
            <Route path="/presentation" element={<RedirecionarPreservandoQuery para="/curso" />} />
            <Route path="/course" element={<RedirecionarPreservandoQuery para="/aula" />} />
            <Route path="/MeusCursos" element={<RedirecionarPreservandoQuery para="/meus-cursos" />} />
            <Route path="/MinhaConta" element={<RedirecionarPreservandoQuery para="/minha-conta" />} />

            {/* Painel de Gestão (GESTOR como espectador, ADMIN e SUPER_ADMIN com gestão) */}
            <Route path="/gestao" element={<RotaPrivada niveisPermitidos={NIVEIS_GESTAO}><Creator /></RotaPrivada>} />
            <Route path="/creator" element={<RedirecionarPreservandoQuery para="/gestao" />} />

            {/* Estúdio de Criação e Edição de Cursos com IA (restrito a ADMIN e SUPER_ADMIN) */}
            <Route path="/estudio-ia" element={<RotaPrivada niveisPermitidos={NIVEIS_ADMIN}><Informacoes /></RotaPrivada>} />
            <Route path="/criar-curso" element={<RedirecionarPreservandoQuery para="/estudio-ia" />} />
            <Route path="/Informacoes" element={<RedirecionarPreservandoQuery para="/estudio-ia" />} />
            <Route path="/Modulo" element={<RedirecionarPreservandoQuery para="/estudio-ia" />} />
            <Route path="/Edicao" element={<RedirecionarPreservandoQuery para="/estudio-ia" />} />
            <Route path="/Finalizacao" element={<RedirecionarPreservandoQuery para="/estudio-ia" />} />

            {/* Gestão de Equipe e Aprovações de Acesso (restrito ao SUPER_ADMIN da empresa) */}
            <Route path="/equipe" element={<RotaPrivada niveisPermitidos={NIVEIS_SUPER_ADMIN}><CadastroFuncionario /></RotaPrivada>} />
            <Route path="/CadastroFuncionario" element={<RedirecionarPreservandoQuery para="/equipe" />} />
            <Route path="/cadastro-funcionario" element={<RedirecionarPreservandoQuery para="/equipe" />} />
            <Route path="/Funcionarios" element={<RedirecionarPreservandoQuery para="/equipe" />} />
            <Route path="/Aprovacoes" element={<RedirecionarPreservandoQuery para="/equipe" />} />

            {/* Fallback 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <AccessibilityWidget />
      </BrowserRouter>
    </main>
  );
}

export default App;
