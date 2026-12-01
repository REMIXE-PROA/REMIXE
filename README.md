<div align="center">
  <img src="frontend/public/REMIXE%20Logo.png" alt="REMIXE Logo" width="120" />
  <h1>REMIXE — Educação Corporativa Multimodal com Inteligência Artificial</h1>
  <p>
    <strong>Transforme vídeos longos, aulas e documentos em trilhas corporativas completas em minutos.</strong><br/>
    Shorts em vídeo • Slides 16:9 • Resumos em PDF • Documentação Técnica • Áudio Narrado MP3 • Tutor IA • Quizzes & Certificação Digital
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-1E3A8A?style=for-the-badge&logo=react&logoColor=white" alt="React" />
    <img src="https://img.shields.io/badge/Spring_Boot-4.1-8B5CF6?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot" />
    <img src="https://img.shields.io/badge/Java-17-0A192F?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 17" />
    <img src="https://img.shields.io/badge/Python_IA-Whisper_%2B_Gemini-3B82F6?style=for-the-badge&logo=python&logoColor=white" alt="Python IA" />
    <img src="https://img.shields.io/badge/MySQL-8.0-1E3A8A?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
    <img src="https://img.shields.io/badge/Acessibilidade-WCAG_2.2_%2B_VLibras-7C3AED?style=for-the-badge" alt="Acessibilidade" />
  </p>
</div>

---

## Sobre o Projeto

O **REMIXE** é uma plataforma **LMS (Learning Management System) corporativa** impulsionada por Inteligência Artificial, projetada para resolver um dos maiores gargalos do treinamento empresarial: **o tempo e o custo para transformar conhecimento técnico em capacitação acessível, engajadora e mensurável**.

Com apenas um link do YouTube, um vídeo `.mp4` ou um documento (`.pdf` / `.pptx`), o motor multimodal do REMIXE estrutura automaticamente um curso inteiro dividido em módulos inteligentes, entregando o mesmo conteúdo em **múltiplos formatos** para atender diferentes perfis de aprendizagem e necessidades de acessibilidade.

---

## Principais Funcionalidades

### 1. Estúdio de Criação com IA (`/estudio-ia`)
- **Processamento Multimodal Automático:** Transcrição inteligente, segmentação de tópicos e geração simultânea de:
  - Cortes de vídeo otimizados para Desktop e Mobile.
  - **Slides 16:9 (`.pptx`)** com identidade visual corporativa.
  - **Resumos Executivos e Documentação Técnica (`.pdf`)**.
  - **Áudio Narrado (`.mp3`)** para consumo estilo podcast.
  - **Quizzes Dinâmicos** e **Tutor IA Contextual** para tirar dúvidas de cada aula.
- **Gestão de Capas:** Extração automática de thumbnail, captura de frame do vídeo, geração de capa editorial temática ou upload personalizado.

### 2. Sala de Aula Multimodal & Experiência do Aluno (`/catalogo`, `/curso`, `/aula`, `/meus-cursos`)
- **Player Customizado com Legendas Sincronizadas (`[CC]`):** Legendas geradas automaticamente a partir da transcrição da aula e salvamento do segundo exato onde o aluno parou.
- **Gamificação & Engajamento:** Sistema de XP, ofensiva de estudos (*streak*), conquistas, aulas favoritas e bloco de anotações pessoais sincronizados no banco de dados.
- **Certificação Digital Oficial:** Emissão de certificados em PDF com **QR Code** e página pública de validação (`/validar-certificado/:codigo`).

### 3. Governança Corporativa & Painel de Gestão (`/gestao`, `/equipe`, `/minha-conta`)
- **Controle de Acesso por Perfil (RBAC):** `ALUNO`, `GESTOR` (espectador), `ADMIN` e `SUPER_ADMIN` (fundador da organização).
- **Fila de Aprovação & Licenças:** Autocadastro de colaboradores com validação oficial de CPF/CNPJ, verificação de e-mail por código OTP de 6 dígitos e controle automático de licenças por plano (`STARTER`, `CORPORATE`, `ENTERPRISE`).
- **Qualidade Contínua:** Avaliação por estrelas e reporte de erros nos materiais com resposta direta do gestor.

### 4. Suíte Completa de Acessibilidade (`Alt + A`)
- **Tradutor Oficial VLibras 3D (Gov.br)** integrado.
- **Central de Acessibilidade REMIXE:** 5 perfis de 1 clique (*Foco & TDAH*, *Leitura & Dislexia*, *Baixa Visão*, *Navegação por Voz*, *Fotossensibilidade*), leitor de voz nativo em `pt-BR` com controle de velocidade, fonte *Lexend*, régua de leitura, máscara *spotlight*, lupa flutuante e 9 filtros visuais (incluindo Daltonismo e Alto Contraste).

---

## Arquitetura & Identidade Visual

| Camada | Tecnologias |
| :--- | :--- |
| **Front-end** | React 19, Vite, React Router, CSS Modules (Paleta `#0A192F` • `#1E3A8A` • `#8B5CF6` • `#3B82F6`) |
| **Back-end** | Java 17, Spring Boot 4.1, Spring Data JPA, Spring Mail, OpenPDF, ZXing (QR Code) |
| **Motor de IA** | Python (`faster-whisper`, `yt-dlp`, `FFmpeg`, Gemini / Groq) + Node.js (`pdfmake`, `pptxgenjs`, `msedge-tts`) |
| **Banco & Segurança** | MySQL 8.0, Hash `PBKDF2WithHmacSHA256`, Tokens `HmacSHA256` (`AuthTokenFilter`) |

---

## Como Rodar Localmente

### Pré-requisitos
- **Java 17+**, **Node.js 20+**, **Python 3.10+**, **FFmpeg** e **MySQL 8.0**.

### 1. Back-end (`http://localhost:8080`)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

### 2. Front-end (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev
```

---

## Coleções de API (Postman & Insomnia)

Todas as **67 rotas** da API estão documentadas e prontas para importação na pasta `backend/`:
- [Postman Collection (`remixe_postman_collection.json`)](backend/remixe_postman_collection.json)
- [Insomnia Collection (`remixe_insomnia_collection.json`)](backend/remixe_insomnia_collection.json)

---

<div align="center">
  <sub>Desenvolvido com 💙 e 💜 para transformar a educação corporativa • <strong>REMIXE</strong></sub>
</div>
