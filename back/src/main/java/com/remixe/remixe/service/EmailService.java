package com.remixe.remixe.service;

import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CompletableFuture;

@Service
public class EmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String smtpUser;

    @Value("${spring.mail.password:}")
    private String smtpPassword;

    @Value("${app.mail.from:nao-responda@remixe.com.br}")
    private String remetentePadrao;

    @Value("${app.mail.resend-api-key:}")
    private String resendApiKey;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    public boolean possuiProvedorConfigurado() {
        boolean temSmtp = mailSender != null
                && smtpUser != null && !smtpUser.isBlank()
                && smtpPassword != null && !smtpPassword.isBlank();
        boolean temResend = resendApiKey != null && !resendApiKey.isBlank();
        return temSmtp || temResend;
    }

    public boolean enviarCodigoRecuperacaoSenha(String emailDestino, String nomeUsuario, String codigoOtp) {
        String assunto = "REMIXE • Código de Recuperação de Senha (" + codigoOtp + ")";
        String html = construirTemplateOtp(
                "Recuperação de Acesso Corporativo",
                "Olá, <strong>" + escaparHtml(nomeUsuario != null ? nomeUsuario : "Colaborador") + "</strong>.",
                "Recebemos uma solicitação para redefinir a senha da sua conta na plataforma <strong>REMIXE</strong>. Utilize o código de 6 dígitos abaixo:",
                codigoOtp,
                "Este código expira em 15 minutos. Caso não tenha solicitado a alteração, ignore este e-mail."
        );
        return dispararEmail(emailDestino, assunto, html);
    }

    public boolean enviarCodigoVerificacaoCadastro(String emailDestino, String codigoOtp) {
        String assunto = "REMIXE • Confirme seu E-mail Corporativo (" + codigoOtp + ")";
        String html = construirTemplateOtp(
                "Confirmação de E-mail Corporativo",
                "Bem-vindo(a) à <strong>REMIXE</strong>!",
                "Para confirmar a autenticidade do seu endereço de e-mail corporativo e concluir o seu cadastro, insira o código de 6 dígitos abaixo:",
                codigoOtp,
                "Este código é válido por 15 minutos."
        );
        return dispararEmail(emailDestino, assunto, html);
    }

    public void enviarNotificacaoAprovacaoContaAsync(String emailDestino, String nomeUsuario, String nomeEmpresa, String nivelAcesso) {
        CompletableFuture.runAsync(() -> {
            String assunto = "REMIXE • Seu acesso à " + (nomeEmpresa != null ? nomeEmpresa : "plataforma") + " foi aprovado!";
            String linkLogin = (frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173") + "/login";
            String html = "<div style=\"font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px;border-radius:16px;background:#0F172A;color:#F8FAFC;\">"
                    + "<h2 style=\"margin:0 0 12px;color:#A78BFA;\">REMIXE • Acesso Corporativo Liberado</h2>"
                    + "<p style=\"font-size:15px;line-height:1.6;color:#E2E8F0;\">Olá, <strong>" + escaparHtml(nomeUsuario) + "</strong>!</p>"
                    + "<p style=\"font-size:15px;line-height:1.6;color:#CBD5E1;\">O administrador da organização <strong>"
                    + escaparHtml(nomeEmpresa != null ? nomeEmpresa : "REMIXE")
                    + "</strong> aprovou o seu cadastro com o perfil <strong>" + escaparHtml(nivelAcesso) + "</strong>.</p>"
                    + "<div style=\"margin:24px 0;\">"
                    + "<a href=\"" + linkLogin + "\" style=\"display:inline-block;padding:12px 24px;border-radius:10px;background:linear-gradient(135deg,#1E3A8A,#7C3AED);color:#FFFFFF;text-decoration:none;font-weight:700;\">Acessar Plataforma REMIXE →</a>"
                    + "</div>"
                    + "<p style=\"font-size:12px;color:#94A3B8;\">Educação Corporativa Multimodal com Inteligência Artificial • REMIXE</p>"
                    + "</div>";
            dispararEmail(emailDestino, assunto, html);
        });
    }

    private boolean dispararEmail(String destino, String assunto, String html) {
        if (destino == null || destino.isBlank()) return false;

        // 1. Tenta via Resend HTTP API se RESEND_API_KEY estiver configurada
        if (resendApiKey != null && !resendApiKey.isBlank()) {
            if (enviarViaResendHttp(destino, assunto, html)) {
                return true;
            }
        }

        // 2. Tenta via SMTP (JavaMailSender) se SMTP_USER e SMTP_PASSWORD estiverem configurados
        if (mailSender != null
                && smtpUser != null && !smtpUser.isBlank()
                && smtpPassword != null && !smtpPassword.isBlank()) {
            try {
                MimeMessage mimeMessage = mailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, false, "UTF-8");
                String from = (remetentePadrao != null && !remetentePadrao.isBlank() && !remetentePadrao.contains("remixe.com.br"))
                        ? remetentePadrao
                        : smtpUser;
                helper.setFrom(from);
                helper.setTo(destino.trim());
                helper.setSubject(assunto);
                helper.setText(html, true);
                mailSender.send(mimeMessage);
                System.out.println("[REMIXE-MAIL] E-mail enviado via SMTP para " + destino);
                return true;
            } catch (Exception e) {
                System.err.println("[REMIXE-MAIL] Falha ao enviar SMTP para " + destino + ": " + e.getMessage());
            }
        }

        System.out.println("[REMIXE-MAIL-SIMULADO] Para: " + destino + " | Assunto: " + assunto);
        return false;
    }

    private boolean enviarViaResendHttp(String destino, String assunto, String html) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) URI.create("https://api.resend.com/emails").toURL().openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Authorization", "Bearer " + resendApiKey.trim());
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

            String from = (remetentePadrao != null && !remetentePadrao.isBlank())
                    ? remetentePadrao
                    : "REMIXE <onboarding@resend.dev>";
            String payload = "{"
                    + "\"from\":\"" + escaparJson(from) + "\","
                    + "\"to\":[\"" + escaparJson(destino.trim()) + "\"],"
                    + "\"subject\":\"" + escaparJson(assunto) + "\","
                    + "\"html\":\"" + escaparJson(html) + "\""
                    + "}";

            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload.getBytes(StandardCharsets.UTF_8));
            }
            int status = conn.getResponseCode();
            if (status >= 200 && status < 300) {
                System.out.println("[REMIXE-MAIL] E-mail enviado via Resend API para " + destino);
                return true;
            }
        } catch (Exception e) {
            System.err.println("[REMIXE-MAIL] Falha Resend API: " + e.getMessage());
        } finally {
            if (conn != null) conn.disconnect();
        }
        return false;
    }

    private String construirTemplateOtp(
            String subtitulo,
            String saudacaoHtml,
            String instrucaoHtml,
            String codigoOtp,
            String rodapeAviso) {
        return "<div style=\"font-family:'Segoe UI',Arial,sans-serif;max-width:540px;margin:0 auto;padding:28px;border-radius:16px;background:#0F172A;color:#F8FAFC;\">"
                + "<div style=\"font-size:12px;font-weight:800;letter-spacing:0.08em;color:#A78BFA;text-transform:uppercase;margin-bottom:6px;\">REMIXE • " + escaparHtml(subtitulo) + "</div>"
                + "<p style=\"font-size:16px;line-height:1.5;color:#F8FAFC;margin:10px 0;\">" + saudacaoHtml + "</p>"
                + "<p style=\"font-size:14px;line-height:1.6;color:#CBD5E1;margin:10px 0 20px;\">" + instrucaoHtml + "</p>"
                + "<div style=\"text-align:center;padding:18px;border-radius:12px;background:#1E293B;border:1px solid #7C3AED;margin:18px 0;\">"
                + "<span style=\"font-size:32px;font-weight:800;letter-spacing:0.25em;color:#FFFFFF;\">" + escaparHtml(codigoOtp) + "</span>"
                + "</div>"
                + "<p style=\"font-size:12.5px;line-height:1.5;color:#94A3B8;margin-top:18px;\">" + escaparHtml(rodapeAviso) + "</p>"
                + "</div>";
    }

    private String escaparHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private String escaparJson(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "");
    }
}
