const fs = require('fs');
const readline = require('readline');
const path = require('path');

const csvPath = path.join(__dirname, 'insert_clientes.csv');
const sqlPath = path.join(__dirname, 'insert_clientes.sql');

async function processLineByLine() {
  const fileStream = fs.createReadStream(csvPath);

  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  const writeStream = fs.createWriteStream(sqlPath);
  
  let isFirstLine = true;
  let batchCount = 0;
  const BATCH_SIZE = 500;

  let queryBuilder = `INSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, razon_social, nombre_comercial, direccion_fiscal, correo, telefono_fijo) VALUES\n`;

  // Helper to format values for SQL
  const formatValue = (val, isString = true) => {
    if (val === undefined || val === null || val.trim() === '') {
      return 'NULL';
    }
    if (isString) {
      // Escape single quotes
      return `'${val.trim().replace(/'/g, "''")}'`;
    }
    return val.trim();
  };

  const getTipoDocumento = (num, tipoCliente) => {
    num = num.trim();
    if (tipoCliente === 'JURIDICA' || num.length === 11) {
      return 'RUC';
    }
    if (num.length === 8 && /^\d+$/.test(num)) {
      return 'DNI';
    }
    if (num.length >= 9 && num.length <= 12 && /[a-zA-Z]/.test(num)) {
       return 'CE';
    }
    // Default fallback
    return 'DNI';
  };

  for await (const line of rl) {
    if (isFirstLine) {
      isFirstLine = false;
      continue; // Skip header
    }

    if (!line.trim()) continue;

    // A simple split by comma works if there are no quoted commas in the CSV fields.
    const columns = line.split(',');
    const tipo_cliente = columns[0];
    const numero_documento = columns[1];
    
    // Si el numero de documento está vacío, saltamos la línea porque no puede ser NULL según la BD
    if (!numero_documento || numero_documento.trim() === '') {
       continue; 
    }

    const nombres = columns[2];
    const apellidos = columns[3];
    const razon_social = columns[4];
    const nombre_comercial = columns[5];
    const direccion_fiscal = columns[6];
    const correo = columns[7];
    const telefono_fijo = columns[8];

    const tipo_documento = getTipoDocumento(numero_documento, tipo_cliente);

    const values = [
      formatValue(tipo_cliente),
      formatValue(tipo_documento),
      formatValue(numero_documento),
      formatValue(nombres),
      formatValue(apellidos),
      formatValue(razon_social),
      formatValue(nombre_comercial),
      formatValue(direccion_fiscal),
      formatValue(correo),
      formatValue(telefono_fijo)
    ].join(', ');

    queryBuilder += `(${values})`;
    batchCount++;

    if (batchCount === BATCH_SIZE) {
      queryBuilder += `\nON CONFLICT (tipo_documento, numero_documento) DO NOTHING;\n\nINSERT INTO clientes (tipo_cliente, tipo_documento, numero_documento, nombres, apellidos, razon_social, nombre_comercial, direccion_fiscal, correo, telefono_fijo) VALUES\n`;
      writeStream.write(queryBuilder);
      queryBuilder = ``;
      batchCount = 0;
    } else {
      queryBuilder += `,\n`;
    }
  }

  // Handle the remaining rows
  if (batchCount > 0) {
    // Remove the trailing comma and newline
    queryBuilder = queryBuilder.slice(0, -2);
    queryBuilder += `\nON CONFLICT (tipo_documento, numero_documento) DO NOTHING;\n`;
    writeStream.write(queryBuilder);
  } else if (queryBuilder.includes('VALUES\n')) {
     // If the last batch was exactly BATCH_SIZE, there might be a dangling INSERT statement
     // We just do nothing since we already wrote it, but we shouldn't write an empty INSERT.
  }

  writeStream.end();
  console.log(`Conversión completada. Archivo guardado en: ${sqlPath}`);
}

processLineByLine().catch(console.error);
