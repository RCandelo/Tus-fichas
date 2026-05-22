 * Script de creación de Superadmin - Tus Fichas Premium
 * Uso: node create-superadmin.mjs
 * 
 * Crea un nuevo usuario superadmin o promueve uno existente.
 */

import { MongoClient } from 'mongodb';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import readline from 'readline';

dotenv.config();

const DB_NAME = process.env.MONGODB_DB || 'loteria_db';
const uri = process.env.MONGODB_URI;

if (!uri) {
    console.error('\n❌ ERROR: No se encontró MONGODB_URI en el archivo .env\n');
    process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(res => rl.question(q, res));

async function main() {
    console.log('\n╔══════════════════════════════════════╗');
    console.log('║🛡️ Crear Superadmin - Tus Fichas Premium║');
    console.log('╚══════════════════════════════════════╝\n');

    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db(DB_NAME);
    const users = db.collection('users');

    // Check if superadmin already exists
    const existing = await users.findOne({ role: 'superadmin' });
    if (existing) {
        console.log(`⚠️  Ya existe un superadmin: "${existing.name}" (${existing.phone})`);
        const confirm = await ask('¿Deseas crear OTRO superadmin de todas formas? (s/n): ');
        if (confirm.toLowerCase() !== 's') {
            console.log('\n✅ Operación cancelada. No se realizaron cambios.\n');
            await client.close();
            rl.close();
            return;
        }
    }

    console.log('\n📋 Ingresa los datos del nuevo Superadmin:\n');
    const name     = await ask('   Nombre completo : ');
    const phone    = await ask('   Teléfono/WhatsApp: ');
    const password = await ask('   Contraseña       : ');

    if (!name || !phone || !password) {
        console.log('\n❌ Todos los campos son obligatorios.\n');
        await client.close();
        rl.close();
        return;
    }

    // Check if phone already used
    const byPhone = await users.findOne({ phone });
    if (byPhone) {
        if (byPhone.role === 'superadmin') {
            console.log(`\n⚠️  Ese teléfono ya es superadmin: "${byPhone.name}"\n`);
            await client.close();
            rl.close();
            return;
        }
        const promote = await ask(`\n⚠️  El teléfono ya existe (${byPhone.name}, rol: ${byPhone.role}). ¿Promover a superadmin y actualizar contraseña? (s/n): `);
        if (promote.toLowerCase() === 's') {
            const hash = await bcrypt.hash(password, 12);
            await users.updateOne({ _id: byPhone._id }, { $set: { role: 'superadmin', password: hash, name } });
            console.log(`\n✅ "${name}" promovido a Superadmin exitosamente.\n`);
        } else {
            console.log('\n✅ Operación cancelada.\n');
        }
        await client.close();
        rl.close();
        return;
    }

    const hash = await bcrypt.hash(password, 12);
    await users.insertOne({
        name,
        phone,
        password: hash,
        role: 'superadmin',
        createdAt: new Date()
    });

    console.log('\n╔══════════════════════════════════════╗');
    console.log(`║  ✅ Superadmin creado exitosamente!  ║`);
    console.log('╚══════════════════════════════════════╝');
    console.log(`\n   Nombre : ${name}`);
    console.log(`   Teléfono: ${phone}`);
    console.log(`   Rol    : superadmin`);
    console.log('\n   Inicia sesión en /login con estos datos.\n');

    await client.close();
    rl.close();
}

main().catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
});
