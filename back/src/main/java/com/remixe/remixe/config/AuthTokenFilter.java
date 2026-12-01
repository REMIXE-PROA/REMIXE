package com.remixe.remixe.config;

import com.remixe.remixe.model.Usuario;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class AuthTokenFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String metodo = request.getMethod();
        if ("OPTIONS".equalsIgnoreCase(metodo)) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        if (ehRotaPublica(metodo, path)) {
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            responderNaoAutorizado(response, "Token de autenticação ausente.");
            return;
        }

        String token = authHeader.substring("Bearer ".length()).trim();
        Usuario.TokenPayload payload = Usuario.validarTokenSessao(token);
        if (payload == null) {
            responderNaoAutorizado(response, "Sessão inválida ou expirada. Faça login novamente.");
            return;
        }

        if (exigeSuperAdmin(metodo, path) && !"SUPER_ADMIN".equalsIgnoreCase(payload.nivelAcesso())) {
            responderProibido(response, "Acesso restrito ao Super Admin da organização.");
            return;
        }

        request.setAttribute("usuarioAutenticadoId", payload.usuarioId());
        request.setAttribute("empresaAutenticadaId", payload.empresaId());
        request.setAttribute("nivelAutenticado", payload.nivelAcesso());
        filterChain.doFilter(request, response);
    }

    private boolean ehRotaPublica(String metodo, String path) {
        if (path == null) return true;
        if (path.startsWith("/usuarios/login")
                || path.startsWith("/usuarios/autocadastro")
                || path.startsWith("/usuarios/verificacao-email")
                || path.startsWith("/usuarios/recuperar-senha")
                || path.startsWith("/certificados/validar")
                || path.startsWith("/download")
                || path.equals("/error")) {
            return true;
        }
        if ("GET".equalsIgnoreCase(metodo) && (path.equals("/empresas") || path.startsWith("/cursos"))) {
            return true;
        }
        if ("POST".equalsIgnoreCase(metodo) && path.equals("/empresas")) {
            return true;
        }
        return false;
    }

    private boolean exigeSuperAdmin(String metodo, String path) {
        if (path == null) return false;
        if (path.matches("^/usuarios/[0-9]+/(aprovar|inativar)$")) {
            return true;
        }
        if ("DELETE".equalsIgnoreCase(metodo) && path.matches("^/usuarios/[0-9]+$")) {
            return true;
        }
        return false;
    }

    private void responderNaoAutorizado(HttpServletResponse response, String mensagem) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"erro\":\"" + mensagem + "\"}");
    }

    private void responderProibido(HttpServletResponse response, String mensagem) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"erro\":\"" + mensagem + "\"}");
    }
}
