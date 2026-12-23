export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCpfCnpj(value?: string | null): string {
  const digits = onlyDigits(value ?? "").slice(0, 14);

  if (digits.length > 11) {
    return digits
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }

  return digits
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/(\d{3})(\d)/, "$1-$2");
}

export function formatCep(value?: string | null): string {
  const digits = onlyDigits(value ?? "").slice(0, 8);
  return digits.replace(/^(\d{5})(\d)/, "$1-$2");
}

export function formatPhone(value?: string | null): string {
  const digits = onlyDigits(value ?? "").slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : "";

  const areaCode = digits.slice(0, 2);
  const number = digits.slice(2);
  const prefixLength = digits.length === 11 ? 5 : 4;
  const formattedNumber =
    number.length > prefixLength
      ? `${number.slice(0, prefixLength)}-${number.slice(prefixLength)}`
      : number;

  return `(${areaCode}) ${formattedNumber}`;
}
