package com.remixe.remixe.controller;

import com.remixe.remixe.dto.empresa.CriarEmpresaDTO;
import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.service.EmpresaService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/empresas")
@CrossOrigin(origins = "*")
public class EmpresaController {
    @Autowired
    EmpresaService service;

    @GetMapping
    public List<Empresa> listarTodos() {
        return service.listarTodos();
    }

    @PostMapping
    public ResponseEntity<?> salvar(@RequestBody CriarEmpresaDTO dto) {
        try {
            Empresa empresaSalva = service.cadastrar(dto);
            return ResponseEntity.status(HttpStatus.CREATED).body(empresaSalva);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(java.util.Map.of("erro", e.getMessage()));
        }
    }
}
