export const DEPARTAMENTOS = ["TI", "FINANCEIRO", "RH", "ADMINISTRATIVO"];

export const ROTULOS_DEPARTAMENTO = {
  TI: "TI & Tecnologia",
  FINANCEIRO: "Financeiro",
  RH: "Recursos Humanos",
  ADMINISTRATIVO: "Administrativo",
};

export const NIVEIS_ACESSO = [
  { valor: "ALUNO", rotulo: "Colaborador (Aluno)" },
  { valor: "GESTOR", rotulo: "Gestor (Espectador)" },
  { valor: "ADMIN", rotulo: "Administrador" },
  { valor: "SUPER_ADMIN", rotulo: "Super Admin (Fundador)" },
];

export function formatarCpf(valor) {
  const digitos = String(valor || "").replace(/\D/g, "").slice(0, 11);
  return digitos
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

export function formatarTelefone(valor) {
  const digitos = String(valor || "").replace(/\D/g, "").slice(0, 11);
  if (digitos.length <= 10) {
    return digitos
      .replace(/^(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }
  return digitos
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2");
}

export function obterIniciais(nome) {
  if (!nome) return "RX";
  const partes = String(nome).trim().split(/\s+/);
  if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function validarCpfOficial(cpfBruto) {
  const cpf = String(cpfBruto || "").replace(/\D/g, "");
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i += 1) {
    soma += Number(cpf[i]) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== Number(cpf[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i += 1) {
    soma += Number(cpf[i]) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  return resto === Number(cpf[10]);
}

export function validarCnpjOficial(cnpjBruto) {
  const cnpj = String(cnpjBruto || "").replace(/\D/g, "");
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let soma = 0;
  for (let i = 0; i < 12; i += 1) {
    soma += Number(cnpj[i]) * pesos1[i];
  }
  let dig1 = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (dig1 !== Number(cnpj[12])) return false;

  soma = 0;
  for (let i = 0; i < 13; i += 1) {
    soma += Number(cnpj[i]) * pesos2[i];
  }
  let dig2 = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  return dig2 === Number(cnpj[13]);
}

export function avaliarRequisitosSenhaCorporativa(senhaBruta) {
  const s = String(senhaBruta || "");
  const min8 = s.length >= 8;
  const maiuscula = /[A-Z]/.test(s);
  const minuscula = /[a-z]/.test(s);
  const numero = /\d/.test(s);
  const simbolo = /[^A-Za-z0-9]/.test(s);
  const valida = min8 && maiuscula && minuscula && numero && simbolo;

  return {
    min8,
    maiuscula,
    minuscula,
    numero,
    simbolo,
    valida,
    mensagemErro: valida
      ? ""
      : "A senha deve conter pelo menos 8 caracteres, letra maiúscula, minúscula, número e símbolo especial (ex: !@#$%).",
  };
}
