import express from 'express';
import clientPromise from './lib/mongodb.js';
import { ObjectId } from 'mongodb';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';
import * as XLSX from 'xlsx';
import { v2 as cloudinary } from 'cloudinary';

dotenv.config();

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const DB_NAME = process.env.MONGODB_DB || 'loteria_db';
const SECRET = process.env.JWT_SECRET || 'secret-loty-rifa';
const SUPERADMIN_NAME  = process.env.SUPERADMIN_NAME;
const SUPERADMIN_PHONE = process.env.SUPERADMIN_PHONE;
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD;

// Helper to get DB
const getDb = async () => {
    const client = await clientPromise;
    return client.db(DB_NAME);
};

// --- SEED: Auto-create superadmin on first deploy ---
const seedSuperAdmin = async () => {
    if (!SUPERADMIN_PHONE || !SUPERADMIN_PASSWORD || !SUPERADMIN_NAME) return;
    try {
        const db = await getDb();
        const existing = await db.collection('users').findOne({ role: 'superadmin' });
        if (existing) return; // Already exists, skip
        const hash = await bcrypt.hash(SUPERADMIN_PASSWORD, 12);
        await db.collection('users').insertOne({
            name: SUPERADMIN_NAME,
            phone: SUPERADMIN_PHONE,
            password: hash,
            role: 'superadmin',
            createdAt: new Date()
        });
        console.log(`[SEED] Superadmin '${SUPERADMIN_NAME}' creado exitosamente.`);
    } catch (err) {
        console.error('[SEED] Error al crear superadmin:', err.message);
    }
};
// Fire and forget on startup
seedSuperAdmin();

// --- AUTH ---

app.post('/api/auth/register', async (req, res) => {
    const { name, phone, password, role, identification } = req.body;
    try {
        const db = await getDb();
        const hash = await bcrypt.hash(password, 10);
        await db.collection('users').insertOne({
           name, phone, role, password: hash, identification: identification || null, createdAt: new Date()
        });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: "Error en registro." }); }
});

app.post('/api/auth/login', async (req, res) => {
    const { phone, password } = req.body;
    try {
        const db = await getDb();
        const user = await db.collection('users').findOne({ phone });
        if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: "Credenciales inválidas" });

        const token = jwt.sign({ id: user._id.toString(), role: user.role }, SECRET);
        res.json({ token, user: { id: user._id.toString(), name: user.name, role: user.role } });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No autenticado" });
    try {
        req.user = jwt.verify(token, SECRET);
        next();
    } catch (err) { res.status(401).json({ error: "Token inválido" }); }
};

// Helper: admin (organizador) + superadmin can manage draws/transactions
const isOrg = (role) => role === 'admin' || role === 'superadmin';
// Helper: only superadmin can manage platform users
const isSuperAdmin = (role) => role === 'superadmin';

// --- DRAWS ---

app.get('/api/draws', async (req, res) => {
  const { code } = req.query;
  try {
    const db = await getDb();
    const query = code ? { share_code: code } : { visibility: 'public', status: { $ne: 'deleted' } };
    const draws = await db.collection('draws').find(query).sort({ createdAt: -1 }).toArray();
    
    const now = new Date();
    const processed = draws.map(d => ({
        ...d,
        is_finalized: d.end_date ? new Date(d.end_date) < now : false
    }));
    res.json(processed);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/draws', authenticate, async (req, res) => {
  if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
  const { title, type, startRange, endRange, price, billsPerNumber, endDate, visibility, selectionMode } = req.body;
  const shareCode = uuidv4().slice(0, 8);
  
  try {
    const db = await getDb();
    const result = await db.collection('draws').insertOne({
        title, type, start_range: parseInt(startRange), end_range: parseInt(endRange),
        price: parseFloat(price), bills_per_number: type === 'lottery' ? parseInt(billsPerNumber || 100) : 1,
        visibility: visibility || 'public',
        selectionMode: selectionMode || 'user',
        status: 'active', end_date: endDate || null, organizerId: req.user.id, share_code: shareCode, createdAt: new Date()
    });
    
    const drawId = result.insertedId.toString();

    const tickets = [];
    for (let i = parseInt(startRange); i <= parseInt(endRange); i++) {
        tickets.push({
            draw_id: drawId, number: i,
            available_bills: type === 'lottery' ? parseInt(billsPerNumber || 100) : 1,
            status: 'available', updatedAt: new Date()
        });
    }
    const chunkSize = 500;
    for (let i = 0; i < tickets.length; i += chunkSize) {
        await db.collection('tickets').insertMany(tickets.slice(i, i + chunkSize));
    }
    res.json({ id: drawId, share_code: shareCode });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/draws/:id', async (req, res) => {
    try {
        const db = await getDb();
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(req.params.id) });
        if (!draw) return res.status(404).json({ error: "No encontrado" });
        
        const organizer = await db.collection('users').findOne({ _id: new ObjectId(draw.organizerId) });
        const now = new Date();
        res.json({ ...draw, is_finalized: draw.end_date ? new Date(draw.end_date) < now : false, organizerPhone: organizer ? organizer.phone : null });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/draws/:id/visibility', authenticate, async (req, res) => {
    if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    try {
        const db = await getDb();
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(req.params.id) });
        if (!draw) return res.status(404).json({ error: "No encontrado" });
        if (draw.organizerId !== req.user.id) return res.status(403).json({ error: "Propio" });

        await db.collection('draws').updateOne({ _id: new ObjectId(req.params.id) }, { $set: { visibility: req.body.visibility } });
        res.json({ success: true, visibility: req.body.visibility });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/draws/:id/selectionMode', authenticate, async (req, res) => {
    if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    try {
        const db = await getDb();
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(req.params.id) });
        if (!draw) return res.status(404).json({ error: "No encontrado" });
        if (draw.organizerId !== req.user.id) return res.status(403).json({ error: "Propio" });

        await db.collection('draws').updateOne({ _id: new ObjectId(req.params.id) }, { $set: { selectionMode: req.body.selectionMode } });
        res.json({ success: true, selectionMode: req.body.selectionMode });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/draws/:id', authenticate, async (req, res) => {
  if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
  try {
    const db = await getDb();
    const draw = await db.collection('draws').findOne({ _id: new ObjectId(req.params.id) });
    if (!draw) return res.status(404).json({ error: "No encontrado" });
    if (draw.organizerId !== req.user.id) return res.status(403).json({ error: "Propio" });

    // Check if there are any NON-VOIDED transactions
    const activeTrans = await db.collection('transactions').countDocuments({ draw_id: req.params.id, status: { $ne: 'void' } });
    if (activeTrans > 0) return res.status(400).json({ error: "No se puede eliminar con ventas activas." });

    await db.collection('draws').deleteOne({ _id: new ObjectId(req.params.id) });
    await db.collection('tickets').deleteMany({ draw_id: req.params.id });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/draws/:id/tickets', async (req, res) => {
    try {
        const db = await getDb();
        const tickets = await db.collection('tickets').find({ draw_id: req.params.id }).sort({ number: 1 }).toArray();
        res.json(tickets);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/purchase', authenticate, async (req, res) => {
    const { drawId, numberItems, requestedQuantity } = req.body;
    try {
        const db = await getDb();
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(drawId) });
        if (!draw) return res.status(404).json({ error: "No encontrado" });

        if (draw.end_date && new Date(draw.end_date) < new Date()) {
            return res.status(400).json({ error: "Sorteo finalizo." });
        }

        let totalQuantity = 0;
        
        if (draw.selectionMode === 'manual') {
            totalQuantity = requestedQuantity || 1;
        } else {
            totalQuantity = numberItems.reduce((acc, curr) => acc + curr.quantity, 0);
            for (const item of numberItems) {
                const ticket = await db.collection('tickets').findOne({ draw_id: drawId, number: item.number });
                if (!ticket || ticket.available_bills < item.quantity) {
                    return res.status(400).json({ error: `Saldo agotado para número ${item.number}` });
                }
            }
        }

        const user = await db.collection('users').findOne({ _id: new ObjectId(req.user.id) });

        await db.collection('transactions').insertOne({
            user_id: req.user.id, user_name: user.name, user_phone: user.phone, draw_id: drawId, 
            total_amount: totalQuantity * draw.price, status: 'pending', items: numberItems || [],
            requestedQuantity: totalQuantity, receipt_url: req.body.receiptUrl || null, createdAt: new Date(), is_manual: false
        });

        if (draw.selectionMode !== 'manual' && numberItems) {
            for (const item of numberItems) {
                await db.collection('tickets').updateOne(
                    { draw_id: drawId, number: item.number },
                    { $inc: { available_bills: -item.quantity }, $set: { updatedAt: new Date() } }
                );
                if (draw.type === 'raffle') {
                    await db.collection('tickets').updateOne({ draw_id: drawId, number: item.number }, { $set: { status: 'sold' } });
                }
            }
        }
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- CLOUDINARY UPLOAD ENDPOINT ---
app.post('/api/upload', authenticate, async (req, res) => {
    const { image } = req.body;
    if (!image) return res.status(400).json({ error: "Falta la imagen" });
    try {
        const uploadResponse = await cloudinary.uploader.upload(image, {
            folder: 'comprobantes',
            resource_type: 'image'
        });
        res.json({ url: uploadResponse.secure_url });
    } catch (err) {
        res.status(500).json({ error: "Error al subir a Cloudinary: " + err.message });
    }
});

// --- ATTACH RECEIPT TO EXISTING TRANSACTION ---
app.put('/api/transactions/:id/receipt', authenticate, async (req, res) => {
    const { receiptUrl } = req.body;
    if (!receiptUrl) return res.status(400).json({ error: "Falta la URL del comprobante" });
    try {
        const db = await getDb();
        const tr = await db.collection('transactions').findOne({ _id: new ObjectId(req.params.id) });
        if (!tr) return res.status(404).json({ error: "Transacción no encontrada" });
        if (tr.user_id !== req.user.id) return res.status(403).json({ error: "No autorizado" });
        
        await db.collection('transactions').updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { receipt_url: receiptUrl, updatedAt: new Date() } }
        );
        res.json({ success: true, receipt_url: receiptUrl });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Admin Endpoints ---

app.get('/api/admin/users/search', authenticate, async (req, res) => {
    if (!isSuperAdmin(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    const { q } = req.query;
    try {
        const db = await getDb();
        const query = q ? { $or: [{ name: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }] } : {};
        const users = await db.collection('users').find(query).limit(20).toArray();
        res.json(users.map(u => ({ id: u._id, name: u.name, phone: u.phone, role: u.role || 'user' })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/users/reset-password', authenticate, async (req, res) => {
    if (!isSuperAdmin(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    const { userId, newPassword } = req.body;
    try {
        const db = await getDb();
        const hash = await bcrypt.hash(newPassword, 10);
        const result = await db.collection('users').updateOne(
            { _id: new ObjectId(userId) },
            { $set: { password: hash } }
        );
        if (result.matchedCount === 0) return res.status(404).json({ error: "Usuario no encontrado" });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put('/api/admin/users/:id', authenticate, async (req, res) => {
    if (!isSuperAdmin(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    const { name, phone } = req.body;
    try {
        const db = await getDb();
        const result = await db.collection('users').updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { name, phone } }
        );
        if (result.matchedCount === 0) return res.status(404).json({ error: "Usuario no encontrado" });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/admin/users/:id', authenticate, async (req, res) => {
    if (!isSuperAdmin(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    try {
        const db = await getDb();
        const result = await db.collection('users').deleteOne({ _id: new ObjectId(req.params.id) });
        if (result.deletedCount === 0) return res.status(404).json({ error: "Usuario no encontrado" });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post('/api/admin/manual-purchase', authenticate, async (req, res) => {
    if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    const { drawId, numberItems, specialName, specialPhone } = req.body;
    try {
        const db = await getDb();
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(drawId) });
        if (!draw) return res.status(404).json({ error: "No encontrado" });

        const totalQuantity = numberItems.reduce((acc, curr) => acc + curr.quantity, 0);

        for (const item of numberItems) {
            const ticket = await db.collection('tickets').findOne({ draw_id: drawId, number: item.number });
            if (!ticket || ticket.available_bills < item.quantity) {
                return res.status(400).json({ error: `Saldo agotado para ${item.number}` });
            }
        }

        await db.collection('transactions').insertOne({
            user_id: 'manual', user_name: specialName, user_phone: specialPhone, draw_id: drawId, 
            total_amount: totalQuantity * draw.price, status: 'confirmed', items: numberItems, 
            requestedQuantity: totalQuantity, createdAt: new Date(), is_manual: true
        });

        for (const item of numberItems) {
            await db.collection('tickets').updateOne(
                { draw_id: drawId, number: item.number },
                { $inc: { available_bills: -item.quantity }, $set: { updatedAt: new Date() } }
            );
            if (draw.type === 'raffle') {
                await db.collection('tickets').updateOne({ draw_id: drawId, number: item.number }, { $set: { status: 'sold' } });
            }
        }
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/admin/transactions/:id/items', authenticate, async (req, res) => {
    if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    const { newItems } = req.body;
    try {
        const db = await getDb();
        const tr = await db.collection('transactions').findOne({ _id: new ObjectId(req.params.id) });
        if (!tr || tr.status === 'void') return res.status(400).json({ error: "Inválida" });
        
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(tr.draw_id) });

        // Restore old items
        if (tr.items && tr.items.length > 0) {
            for (const item of tr.items) {
                await db.collection('tickets').updateOne(
                    { draw_id: tr.draw_id, number: item.number },
                    { $inc: { available_bills: item.quantity }, $set: { status: 'available', updatedAt: new Date() } }
                );
            }
        }

        // Verify and take new items
        for (const item of newItems) {
            const ticket = await db.collection('tickets').findOne({ draw_id: tr.draw_id, number: item.number });
            if (!ticket || ticket.available_bills < item.quantity) {
                // Re-take old items to avoid losing state if it fails... (simplified rollback approach)
                return res.status(400).json({ error: `Saldo insuficiente para ${item.number}` });
            }
        }

        for (const item of newItems) {
            await db.collection('tickets').updateOne(
                { draw_id: tr.draw_id, number: item.number },
                { $inc: { available_bills: -item.quantity }, $set: { updatedAt: new Date() } }
            );
            if (draw && draw.type === 'raffle') {
                await db.collection('tickets').updateOne({ draw_id: tr.draw_id, number: item.number }, { $set: { status: 'sold' } });
            }
        }

        await db.collection('transactions').updateOne(
            { _id: new ObjectId(req.params.id) }, 
            { $set: { items: newItems, requestedQuantity: newItems.reduce((a,c)=>a+c.quantity, 0) } }
        );

        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/admin/draws', authenticate, async (req, res) => {
    const db = await getDb();
    const draws = await db.collection('draws').find({ organizerId: req.user.id }).sort({ createdAt: -1 }).toArray();
    const now = new Date();
    res.json(draws.map(d => ({ ...d, is_finalized: d.end_date ? new Date(d.end_date) < now : false })));
});

app.get('/api/admin/transactions', authenticate, async (req, res) => {
    const db = await getDb();
    const transactions = await db.collection('transactions').aggregate([
        { $addFields: { d_id: { $toObjectId: "$draw_id" } } },
        { $lookup: { from: 'draws', localField: 'd_id', foreignField: '_id', as: 'draw' } },
        { $unwind: "$draw" },
        { $match: { "draw.organizerId": req.user.id } },
        { $addFields: { draw_title: "$draw.title" } },
        { $sort: { createdAt: -1 } }
    ]).toArray();
    res.json(transactions);
});

// --- Summary by benefactor (razón social) ---
app.get('/api/admin/summary/:drawId', authenticate, async (req, res) => {
    if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    try {
        const db = await getDb();
        const draw = await db.collection('draws').findOne({ _id: new ObjectId(req.params.drawId) });
        if (!draw) return res.status(404).json({ error: "Sorteo no encontrado" });
        if (draw.organizerId !== req.user.id) return res.status(403).json({ error: "No autorizado" });

        const transactions = await db.collection('transactions')
            .find({ draw_id: req.params.drawId, status: { $ne: 'void' } })
            .toArray();

        const summaryMap = {};
        let totalConfirmed = 0;
        let totalPending = 0;
        let totalCollected = 0;
        let totalPendingAmount = 0;

        transactions.forEach(t => {
            const key = t.user_name || 'Anónimo';
            if (!summaryMap[key]) {
                summaryMap[key] = {
                    name: key,
                    phone: t.user_phone || '',
                    totalCupos: 0,
                    paidCupos: 0,
                    pendingCupos: 0,
                    totalAmount: 0,
                    paidAmount: 0,
                    pendingAmount: 0,
                    transactions: 0,
                    paidTransactions: 0,
                    hasPending: false,
                };
            }
            const entry = summaryMap[key];
            const cupos = t.requestedQuantity || 0;
            const amount = t.total_amount || 0;

            entry.transactions++;
            entry.totalCupos += cupos;
            entry.totalAmount += amount;

            if (t.status === 'confirmed') {
                entry.paidCupos += cupos;
                entry.paidAmount += amount;
                entry.paidTransactions++;
                totalConfirmed++;
                totalCollected += amount;
            } else {
                entry.pendingCupos += cupos;
                entry.pendingAmount += amount;
                entry.hasPending = true;
                totalPending++;
                totalPendingAmount += amount;
            }
        });

        const byBenefactor = Object.values(summaryMap).sort((a, b) => b.paidAmount - a.paidAmount);

        res.json({
            draw: { title: draw.title, price: draw.price, type: draw.type },
            totals: {
                confirmedTransactions: totalConfirmed,
                pendingTransactions: totalPending,
                totalTransactions: transactions.length,
                totalCollected: parseFloat(totalCollected.toFixed(2)),
                pendingAmount: parseFloat(totalPendingAmount.toFixed(2)),
                uniqueBenefactors: byBenefactor.length,
            },
            byBenefactor,
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/confirm-payment', authenticate, async (req, res) => {
    const db = await getDb();
    await db.collection('transactions').updateOne({ _id: new ObjectId(req.body.transactionId) }, { $set: { status: 'confirmed' } });
    res.json({ success: true });
});

app.post('/api/admin/void-transaction', authenticate, async (req, res) => {
    if (!isOrg(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    try {
        const db = await getDb();
        const tr = await db.collection('transactions').findOne({ _id: new ObjectId(req.body.transactionId) });
        if (!tr || tr.status === 'void') return res.status(400).json({ error: "Invalida" });

        // Restore Stock
        for (const item of tr.items) {
            await db.collection('tickets').updateOne(
                { draw_id: tr.draw_id, number: item.number },
                { 
                    $inc: { available_bills: item.quantity },
                    $set: { status: 'available', updatedAt: new Date() } 
                }
            );
        }

        await db.collection('transactions').updateOne({ _id: new ObjectId(req.body.transactionId) }, { $set: { status: 'void', voidedAt: new Date() } });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/admin/export/:drawId', authenticate, async (req, res) => {
    try {
        const db = await getDb();
        const transactions = await db.collection('transactions').find({ draw_id: req.params.drawId, status: { $ne: 'void' } }).toArray();
        const data = [];
        transactions.forEach(t => {
            t.items.forEach(item => {
                data.push({
                    "Nombre": t.user_name, "Telefono": t.user_phone, "Numero": item.number,
                    "Cantidad": item.quantity, "Total": t.total_amount, "Estado Pago": t.status, "Fecha": t.createdAt.toLocaleString()
                });
            });
        });

        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(workbook, worksheet, "Ventas");
        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="ventas.xlsx"`);
        res.send(buffer);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/user/history', authenticate, async (req, res) => {
    const db = await getDb();
    res.json(await db.collection('transactions').aggregate([
        { $match: { user_id: req.user.id } },
        { $addFields: { d_id: { $toObjectId: "$draw_id" } } },
        { $lookup: { from: 'draws', localField: 'd_id', foreignField: '_id', as: 'draw' } },
        { $unwind: "$draw" },
        { $addFields: { draw_title: "$draw.title" } },
        { $sort: { createdAt: -1 } }
    ]).toArray());
});

// --- Role Management (superadmin only) ---

// List all users with their roles
app.get('/api/admin/all-users', authenticate, async (req, res) => {
    if (!isSuperAdmin(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    try {
        const db = await getDb();
        const users = await db.collection('users').find({}).project({ password: 0 }).toArray();
        res.json(users.map(u => ({ id: u._id, name: u.name, phone: u.phone, role: u.role || 'user' })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Update a specific user's role (superadmin only)
// Valid roles: user, admin, superadmin
app.patch('/api/admin/users/:id/role', authenticate, async (req, res) => {
    if (!isSuperAdmin(req.user.role)) return res.status(403).json({ error: "No autorizado" });
    const { role } = req.body;
    if (!['user', 'admin', 'superadmin'].includes(role)) {
        return res.status(400).json({ error: "Rol inválido. Debe ser: user, admin o superadmin" });
    }
    // Prevent self-demotion
    if (req.params.id === req.user.id && role !== 'superadmin') {
        return res.status(400).json({ error: "No puedes cambiar tu propio rol de superadmin" });
    }
    try {
        const db = await getDb();
        const result = await db.collection('users').updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { role } }
        );
        if (result.matchedCount === 0) return res.status(404).json({ error: "Usuario no encontrado" });
        res.json({ success: true, role });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

export default app;
