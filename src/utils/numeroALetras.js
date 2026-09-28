export const numeroALetras = (numero, currency = 'SOLES') => {
  const unidades = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const decenas = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE'];
  const decenasMultiplos = ['', '', 'VEINTI', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  const convertirGrupo = (n) => {
    let texto = '';
    if (n === 100) return 'CIEN';
    if (n > 99) {
      texto += centenas[Math.floor(n / 100)] + ' ';
      n %= 100;
    }
    if (n > 20) {
      texto += decenasMultiplos[Math.floor(n / 10)] + (n % 10 > 0 ? ' Y ' : '');
      n %= 10;
    }
    if (n > 9 && n <= 20) {
      texto += decenas[n - 10] + ' ';
      n = 0;
    }
    if (n > 0) {
      texto += unidades[n] + ' ';
    }
    return texto.trim();
  };

  if (numero === 0) return `CERO Y 00/100 ${currency}`;

  const parteEntera = Math.floor(numero);
  const parteDecimal = Math.round((numero - parteEntera) * 100);

  let textoLetras = '';
  let tempEntera = parteEntera;

  if (tempEntera > 999999) {
    const millones = Math.floor(tempEntera / 1000000);
    textoLetras += millones === 1 ? 'UN MILLON ' : convertirGrupo(millones) + ' MILLONES ';
    tempEntera %= 1000000;
  }
  
  if (tempEntera > 999) {
    const miles = Math.floor(tempEntera / 1000);
    textoLetras += miles === 1 ? 'MIL ' : convertirGrupo(miles) + ' MIL ';
    tempEntera %= 1000;
  }
  
  if (tempEntera > 0) {
    textoLetras += convertirGrupo(tempEntera);
  }

  const decimalStr = parteDecimal.toString().padStart(2, '0');
  
  return `${textoLetras.trim()} Y ${decimalStr}/100 ${currency}`;
};
