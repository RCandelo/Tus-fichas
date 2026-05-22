import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { LayoutDashboard, Settings, User, Ticket, CheckCircle, Clock, Save, FileText, Plus, LogOut, Copy, Share2, Search, X, Calendar, Trash2, Download, Phone, RefreshCw, Eye, Grid, Bell, Check, Lock, Globe, Crown, Gem, Coins, Upload, Play, Trophy, Edit2 } from 'lucide-react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import confetti from 'canvas-confetti';

// Base API URL
const API_URL = '/api';

const formatWaLink = (phone) => phone ? `https://wa.me/${phone.toString().replace(/\D/g, '')}` : '#';

// Simple Error Boundary to catch crashes
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, errorInfo) { console.error("Error caught by boundary:", error, errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '4rem', textAlign: 'center', color: '#ef4444' }}>
          <h1>Oops! Algo salió mal.</h1>
          <p>{this.state.error?.message}</p>
          <button onClick={() => window.location.reload()} className="btn btn-primary" style={{ marginTop: '2rem' }}>Recargar Página</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Notification Context ---
const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const [notifs, setNotifs] = useState([]);

  const notify = useCallback((msg, type = 'success') => {
    const id = Math.random().toString(36).substr(2, 9);
    setNotifs(prev => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setNotifs(prev => prev.filter(n => n.id !== id));
    }, 4500);
  }, []);

  return (
    <NotificationContext.Provider value={{ notify }}>
      {children}
      <div style={{ position: 'fixed', top: '1.5rem', right: '1.5rem', zIndex: 1000, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {notifs.map(n => (
          <div key={n.id} className="fade-in shadow-xl glass-panel" style={{ 
            padding: '1.2rem 2rem', 
            borderRadius: '1.2rem', 
            background: n.type === 'success' ? 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)' : '#1e293b', 
            color: n.type === 'success' ? '#0b0f19' : '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            minWidth: '280px',
            fontSize: '1.1rem',
            fontWeight: 900,
            border: n.type === 'success' ? '1px solid #f5cf53' : '1px solid rgba(255,255,255,0.1)'
          }}>
            {n.type === 'success' ? (Crown ? <Crown size={20} fill="#0b0f19"/> : <Check size={20}/>) : <X size={20}/>}
            {n.msg}
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

const useNotify = () => useContext(NotificationContext);

// --- Auth Context ---
const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const t = localStorage.getItem('token');
    const u = JSON.parse(localStorage.getItem('user'));
    return t ? { token: t, user: u } : null;
  });

  const login = (data) => {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setAuth(data);
  };

  const logout = () => { localStorage.clear(); setAuth(null); };

  return <AuthContext.Provider value={{ auth, login, logout }}>{children}</AuthContext.Provider>;
};

const useAuth = () => useContext(AuthContext);

// --- Navbar ---

const Navbar = () => {
  const { auth, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="header shadow-sm sticky-navbar glass">
      <div className="container nav">
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <div style={{ background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', color: '#0b0f19', padding: '0.5rem', borderRadius: '0.8rem', display:'flex' }}>
            {Crown ? <Crown size={24} fill="#0b0f19"/> : <Ticket size={24}/>}
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing:'-1px', color:'#f8fafc' }}>Tus Fichas <span style={{ color:'#d4af37' }}>Premium</span></span>
        </Link>
        {auth ? (
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
            <div className="nav-links">
                <Link to="/" className="nav-link">Sorteos VIP</Link>
                <Link to="/portal" className="nav-link">Mis Fichas</Link>
                {(auth.user.role === 'admin' || auth.user.role === 'superadmin') && (
                  <>
                    <Link to="/admin" className="nav-link">Consola VIP</Link>
                    <Link to="/sorteo" className="nav-link">Sorteo Ruleta</Link>
                  </>
                )}
            </div>
            <button onClick={()=>{logout(); navigate('/login');}} className="btn icon-btn" style={{ color:'#ef4444' }} title="Cerrar"><LogOut size={20}/></button>
            </div>
        ) : (
            <div style={{ display:'flex', gap:'0.8rem' }}>
                <Link to="/login" className="btn btn-secondary">Entrar</Link>
                <Link to="/register" className="btn btn-primary">Unirse</Link>
            </div>
        )}
      </div>
    </header>
  );
};

// --- Pages ---

function Home() {
  const [draws, setDraws] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params] = useSearchParams();
  const code = params.get('code');

  useEffect(() => { 
    setLoading(true);
    axios.get(code ? `${API_URL}/draws?code=${code}` : `${API_URL}/draws`)
      .then(res => {
          if (Array.isArray(res.data)) setDraws(res.data);
          else setDraws([]);
      })
      .catch(() => setDraws([]))
      .finally(() => setLoading(false));
  }, [code]);

  if (loading) return (
    <div className="container" style={{ textAlign:'center', padding:'5rem' }}>
        <div className="pulse-gold">
            {Crown ? <Crown size={50} color="#d4af37" fill="#d4af37"/> : <div style={{ fontSize:'2rem' }}>👑</div>}
        </div>
    </div>
  );

  return (
    <main className="container" style={{ padding: '4rem 1rem' }}>
      {(!draws || draws.length === 0) ? (
        <div className="fade-in glass" style={{ textAlign:'center', padding:'6rem 1rem', borderRadius:'3rem', border:'3px dashed rgba(212,175,55,0.3)' }}>
            <div style={{ color:'#d4af37', marginBottom:'2rem' }}>
                {Crown ? <Crown size={100} style={{ margin:'0 auto' }} fill="rgba(212,175,55,0.1)"/> : <div style={{ fontSize:'4rem' }}>👑</div>}
            </div>
            <h1 style={{ fontWeight:900, fontSize:'3rem', color:'#f8fafc', letterSpacing:'-1px' }}>Sorteos VIP Exclusivos</h1>
            <p style={{ marginTop:'1.5rem', color:'#94a3b8', fontSize:'1.3rem', maxWidth:'600px', margin:'1.5rem auto', lineHeight:1.6 }}>
                Actualmente no hay tómbolas públicas activas. Si posees un código o enlace directo de una **Tómbola** o **Jugada VIP**, úsalo para ingresar.
            </p>
            <div style={{ marginTop:'3rem' }}>
                <Link to="/login" className="btn btn-primary" style={{ padding:'1.2rem 3rem', fontSize:'1.1rem' }}>Ingresar como Organizador</Link>
            </div>
        </div>
      ) : (
        <div className="grid-responsive">
          {draws.map(d => (
              <div key={d._id} className="card shadow-lg fade-in hover-scale" style={{ opacity: d.is_finalized ? 0.7 : 1, borderTop:'5px solid #d4af37' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'1.8rem', alignItems:'center' }}>
                      <span className="badge-new" style={{ background: d.is_finalized ? 'rgba(30, 41, 59, 0.5)' : 'rgba(212, 175, 55, 0.15)', color:'#d4af37', fontWeight:900, textTransform:'uppercase' }}>{d.is_finalized ? 'Completado' : (d.type === 'raffle' ? 'Tómbola VIP' : 'Jugada Premium')}</span>
                      <span className="price-tag">${(d.price || 0).toFixed(2)} <small style={{ fontSize:'0.7rem', opacity:0.5, color:'var(--text-muted)' }}>/ ficha</small></span>
                  </div>
                  <h3 style={{ marginBottom:'3rem', fontSize:'1.6rem', fontWeight:900, color:'#f8fafc' }}>{d.title}</h3>
                  <Link to={`/draw/${d._id}`} className="btn btn-primary w-full text-center" style={{ padding:'1.1rem', fontSize:'1.1rem', fontWeight:800 }}>👑 Adquirir Fichas</Link>
              </div>
          ))}
        </div>
      )}
    </main>
  );
};

function DrawDetail() {
    const { id } = useParams();
    const { auth } = useAuth();
    const { notify } = useNotify();
    const navigate = useNavigate();
    const [draw, setDraw] = useState(null);
    const [tickets, setTickets] = useState([]);
    const [selectedItems, setSelectedItems] = useState(() => {
        const s = localStorage.getItem(`sel_${id}`);
        try { return s ? JSON.parse(s) : []; } catch { return []; }
    });
    const [requestedQuantity, setRequestedQuantity] = useState(1);
    const [activeNumber, setActiveNumber] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [confirmModal, setConfirmModal] = useState(null);
    const [checkoutModal, setCheckoutModal] = useState(false);
    const [receiptUrl, setReceiptUrl] = useState(null);
    const [isUploading, setIsUploading] = useState(false);

    useEffect(() => { localStorage.setItem(`sel_${id}`, JSON.stringify(selectedItems)); }, [selectedItems, id]);
    useEffect(() => {
        const fetchTickets = () => axios.get(`${API_URL}/draws/${id}/tickets`).then(res => setTickets(res.data)).catch(()=>setTickets([]));
        const fetchDraw = () => axios.get(`${API_URL}/draws/${id}`).then(res => setDraw(res.data)).catch(()=>setDraw(null));
        
        fetchTickets();
        fetchDraw();

        const interval = setInterval(fetchTickets, 10000); // Poll tickets every 10s
        return () => clearInterval(interval);
    }, [id]);

    const handleConfirm = async () => {
        if (!auth) { navigate(`/login?redirectTo=${encodeURIComponent(window.location.pathname)}`); return; }
        setCheckoutModal(true);
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            notify("Por favor, selecciona un archivo de imagen válido", "error");
            return;
        }
        
        setIsUploading(true);
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onloadend = async () => {
            try {
                const base64Data = reader.result;
                const res = await axios.post(`${API_URL}/upload`, { image: base64Data }, {
                    headers: { Authorization: `Bearer ${auth.token}` }
                });
                setReceiptUrl(res.data.url);
                notify("Comprobante subido exitosamente");
            } catch (err) {
                notify(err.response?.data?.error || "Error al subir la imagen", "error");
            } finally {
                setIsUploading(false);
            }
        };
    };

    const submitPurchase = async (customReceiptUrl = undefined) => {
        const finalReceiptUrl = customReceiptUrl !== undefined ? customReceiptUrl : receiptUrl;
        try {
            await axios.post(`${API_URL}/purchase`, { 
                drawId: id, 
                numberItems: selectedItems, 
                requestedQuantity, 
                receiptUrl: finalReceiptUrl 
            }, { headers: { Authorization: `Bearer ${auth.token}` } });
            
            localStorage.removeItem(`sel_${id}`);
            if (finalReceiptUrl) {
                notify("Tu reserva VIP ha sido registrada con tu comprobante de pago");
            } else {
                notify("Tu reserva de fichas ha sido registrada. Recuerda subir tu comprobante de pago después");
            }
            setCheckoutModal(false);
            setReceiptUrl(null);
            navigate('/portal');
        } catch (err) { 
            notify(err.response?.data?.error || "Error al registrar reserva de fichas", "error"); 
        }
    };

    if (!draw) return <div className="container" style={{ padding:'5rem', textAlign:'center', color:'#f8fafc' }}>Cargando sorteo VIP...</div>;
    const totalCount = draw.selectionMode === 'manual' ? requestedQuantity : selectedItems.reduce((a, c) => a + c.quantity, 0);
    const pad = (draw.end_range || 10).toString().length;

    return (
        <>
        <main className="container" style={{ padding: '4rem 1rem' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'4.5rem', gap:'2rem' }}>
                <div>
                    <h1 style={{ fontSize:'3.2rem', fontWeight:1000, letterSpacing:'-2px', lineHeight:1, color:'#f8fafc' }}>{draw.title}</h1>
                    {draw.organizerPhone && (
                        <div style={{ display:'flex', alignItems:'center', gap:'0.5rem', marginTop:'1rem', color:'#94a3b8', fontWeight:800 }}>
                            <Phone size={18}/> <a href={formatWaLink(draw.organizerPhone)} target="_blank" rel="noreferrer" style={{ color:'inherit', textDecoration:'underline' }}>{draw.organizerPhone}</a>
                        </div>
                    )}
                </div>
                <div style={{ textAlign:'right', flexShrink:0 }}>
                   <div style={{ opacity:0.6, fontSize:'0.9rem', fontWeight:1000, color:'#94a3b8', letterSpacing:'0.5px' }}>PRECIO POR FICHA</div>
                   <h2 style={{ color:'#d4af37', fontWeight:1000, fontSize:'3.2rem', textShadow:'0 0 15px rgba(212,175,55,0.3)' }}>${(draw.price || 0).toFixed(2)}</h2>
                </div>
            </div>
            <div className="card shadow-xl glass" style={{ marginBottom:'160px', padding:'3rem', borderRadius:'2.5rem', border:'1px solid rgba(212,175,55,0.2)' }}>
                {draw.selectionMode === 'manual' ? (
                    <div style={{ textAlign:'center', padding:'3rem 1rem' }}>
                        <h2 style={{ fontSize:'2rem', fontWeight:900, color:'#f8fafc', marginBottom:'1rem' }}>¿Cuántas fichas deseas adquirir?</h2>
                        <p style={{ color:'#94a3b8', marginBottom:'2.5rem', maxWidth:'500px', margin:'0 auto 2.5rem' }}>El organizador te asignará tus números de la suerte directamente tras la validación de tu reserva.</p>
                        <div style={{ display:'inline-flex', alignItems:'center', background:'rgba(255, 255, 255, 0.05)', padding:'1rem', borderRadius:'2rem', gap:'2rem', border:'1px solid rgba(255,255,255,0.08)' }}>
                            <button className="circular-btn" disabled={requestedQuantity <= 1} onClick={() => setRequestedQuantity(prev => Math.max(1, prev-1))} style={{ width:'50px', height:'50px', background:'rgba(255,255,255,0.1)', color:'#d4af37', fontWeight:1000, fontSize:'1.5rem', border:'none', cursor:'pointer' }}>-</button>
                            <span style={{ fontSize:'3rem', fontWeight:1000, color:'#f8fafc', minWidth:'80px', textAlign:'center' }}>{requestedQuantity}</span>
                            <button className="circular-btn" onClick={() => setRequestedQuantity(prev => prev+1)} style={{ width:'50px', height:'50px', background:'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', color:'#0b0f19', fontWeight:1000, fontSize:'1.5rem', border:'none', cursor:'pointer', boxShadow:'0 4px 15px rgba(212,175,55,0.3)' }}>+</button>
                        </div>
                    </div>
                ) : (
                    <>
                    {tickets.length > 100 && (
                    <div style={{ marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'center', background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '1.5rem', border: '1px solid rgba(212,175,55,0.2)' }}>
                        <Search size={24} color="#d4af37" />
                        <input 
                            type="text" 
                            placeholder="Buscar tu número de la suerte..." 
                            className="bg-transparent border-none outline-none w-full text-white placeholder-muted"
                            style={{ fontSize: '1.2rem', padding: '0.5rem', border: 'none', background: 'transparent', color:'#f8fafc' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && <button onClick={() => setSearchTerm('')} style={{ border:'none', background:'none', cursor:'pointer' }}><X size={24} color="#94a3b8"/></button>}
                    </div>
                )}
                <div className="number-grid">
                    {tickets.filter(t => t.number.toString().padStart(pad, '0').includes(searchTerm)).map(t => {
                        const sel = selectedItems.find(x => x.number === t.number);
                        const dis = t.available_bills === 0 || t.status === 'sold' || draw.is_finalized;
                        
                        return (
                            <div key={t.number} style={{ position: 'relative' }}>
                                <button className={`number-item ${dis ? 'disabled' : ''} ${sel ? 'selected' : ''}`}
                                    onClick={() => {
                                        if (dis) return;
                                        if (sel) {
                                            setSelectedItems(selectedItems.filter(x => x.number !== t.number));
                                        } else {
                                            setSelectedItems([...selectedItems, { number: t.number, quantity: 1 }]);
                                        }
                                    }} style={{ minWidth:'85px', padding:'1.2rem 0.5rem', borderRadius:'1.2rem', width: '100%', height:'100%' }}>
                                    <div style={{ display:'flex', flexDirection:'column', alignItems: 'center' }}>
                                        <span style={{ fontSize:'1.8rem', fontWeight:1000 }}>{t.number.toString().padStart(pad, '0')}</span>
                                        {draw.type === 'lottery' && !sel && <small style={{ fontSize:'0.7rem', opacity:0.6 }}>Stock:{t.available_bills}</small>}
                                        {sel && <small style={{ fontWeight:1000, color:'#d4af37' }}>({sel.quantity} {sel.quantity === 1 ? 'ficha' : 'fichas'})</small>}
                                    </div>
                                </button>
                                
                                {sel && draw.type === 'lottery' && (
                                    <div style={{ 
                                        position: 'absolute', bottom: '-15px', left: '50%', transform: 'translateX(-50%)', 
                                        display: 'flex', gap: '0.2rem', background: '#131a26', padding: '0.3rem', 
                                        borderRadius: '1rem', boxShadow: '0 4px 12px rgba(0,0,0,0.5)', zIndex: 10,
                                        border:'1px solid rgba(212,175,55,0.3)'
                                    }}>
                                        <button onClick={(e) => {
                                            e.stopPropagation();
                                            const newQty = Math.max(1, sel.quantity - 1);
                                            setSelectedItems(selectedItems.map(x => x.number === t.number ? { ...x, quantity: newQty } : x));
                                        }} style={{ background: 'none', border: 'none', color: 'white', padding: '0 0.5rem', cursor: 'pointer', fontWeight: 1000 }}>-</button>
                                        <button onClick={(e) => {
                                            e.stopPropagation();
                                            const newQty = Math.min(t.available_bills, sel.quantity + 1);
                                            setSelectedItems(selectedItems.map(x => x.number === t.number ? { ...x, quantity: newQty } : x));
                                        }} style={{ background: 'none', border: 'none', color: 'white', padding: '0 0.5rem', cursor: 'pointer', fontWeight: 1000 }}>+</button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                </>
            )}
            </div>


            {totalCount > 0 && (
                <div className="card shadow-2xl glass-effect fade-in" style={{ 
                    position: 'fixed', 
                    bottom: '2rem', 
                    left: '50%', 
                    transform: 'translateX(-50%)', 
                    width: 'calc(100% - 3rem)', 
                    maxWidth: '1000px', 
                    zIndex: 4000, 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    padding: '1.5rem 3rem', 
                    borderRadius: '2.5rem', 
                    background: 'rgba(19, 26, 38, 0.95)', 
                    backdropFilter: 'blur(15px)',
                    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
                    border: '1px solid rgba(212, 175, 55, 0.3)'
                }}>
                    <div>
                        <div style={{ opacity:0.8, fontSize:'0.9rem', fontWeight:1000, color:'#d4af37', letterSpacing: '0.5px' }}>TOTAL COMPRA DE FICHAS ({totalCount})</div>
                        <h2 style={{ color:'#f8fafc', fontWeight:1000, fontSize:'2.8rem', letterSpacing:'-1px', margin: 0, lineHeight: 1 }}>${(totalCount * draw.price).toFixed(2)}</h2>
                    </div>
                    <button className="btn btn-primary lg-btn" style={{ padding:'1rem 3rem', fontSize:'1.2rem', background:'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', color:'#0b0f19', borderRadius:'1.5rem', fontWeight:1000, cursor: 'pointer', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', boxShadow:'0 4px 15px rgba(212,175,55,0.3)' }} onClick={handleConfirm}>
                        Adquirir Fichas VIP <CheckCircle size={20}/>
                    </button>
                </div>
            )}

        </main>
        {confirmModal && (
            <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.7)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'400px', padding:'3rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', textAlign: 'center' }}>
                    <div style={{ background: 'rgba(212,175,55,0.1)', color: '#d4af37', width: '60px', height: '60px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                        <Bell size={32} />
                    </div>
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 1000, color: '#f8fafc', marginBottom: '1rem', letterSpacing: '-0.5px' }}>{confirmModal.title}</h3>
                    <p style={{ color: '#94a3b8', fontSize: '1.1rem', lineHeight: 1.6, marginBottom: '2.5rem' }}>{confirmModal.message}</p>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-secondary flex-grow" style={{ padding: '1rem', fontWeight: 800, borderRadius: '1.2rem' }} onClick={() => setConfirmModal(null)}>Cancelar</button>
                        <button className="btn flex-grow" style={{ padding: '1rem', background: '#d4af37', color: '#0b0f19', fontWeight: 800, borderRadius: '1.2rem' }} onClick={confirmModal.onConfirm}>Confirmar Acción</button>
                    </div>
                </div>
            </div>
        )}

        {checkoutModal && (
            <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.7)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'480px', padding:'2.5rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', maxHeight:'90vh', overflowY:'auto' }}>
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 1000, color: '#f8fafc', marginBottom: '0.5rem', letterSpacing: '-0.5px', textAlign: 'center' }}>Finalizar Compra de Fichas</h3>
                    <p style={{ color: '#94a3b8', fontSize: '1rem', textAlign: 'center', marginBottom: '2rem' }}>
                        Estás reservando <strong>{totalCount}</strong> {totalCount === 1 ? 'ficha' : 'fichas'} por un valor total de <strong style={{ color:'#d4af37' }}>${(totalCount * draw.price).toFixed(2)}</strong>.
                    </p>
                    
                    <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '1.2rem', borderRadius: '1.5rem', marginBottom: '2rem', border: '1px dashed rgba(212, 175, 55, 0.3)' }}>
                        <h4 style={{ fontWeight: 800, color: '#f8fafc', marginBottom: '0.5rem', fontSize: '0.95rem' }}>💰 Instrucciones de Pago:</h4>
                        <p style={{ color: '#94a3b8', fontSize: '0.85rem', lineHeight: 1.5 }}>
                            Realiza tu pago directamente al organizador. Puedes contactarlo por WhatsApp para coordinar el método de pago:
                        </p>
                        {draw.organizerPhone && (
                            <a href={formatWaLink(draw.organizerPhone)} target="_blank" rel="noreferrer" className="btn" style={{ marginTop: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem', fontSize: '0.9rem', borderRadius: '1rem', background: '#25d366', color: 'white', border: 'none', fontWeight: 800, textDecoration: 'none' }}>
                                <Phone size={16}/> Contactar por WhatsApp
                            </a>
                        )}
                    </div>

                    <div style={{ marginBottom: '2rem' }}>
                        <label style={{ fontWeight: 900, color: '#f8fafc', display: 'block', marginBottom: '0.8rem', fontSize: '0.95rem' }}>
                            📸 Adjunta tu Comprobante de Pago (Requerido):
                        </label>
                        
                        {receiptUrl ? (
                            <div style={{ position: 'relative', borderRadius: '1.5rem', overflow: 'hidden', border: '3px solid #d4af37', height: '180px', background: '#131a26', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <img src={receiptUrl} alt="Comprobante" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                <button onClick={() => setReceiptUrl(null)} style={{ position: 'absolute', top: '10px', right: '10px', background: '#d4af37', border: 'none', color: '#0b0f19', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.5)', fontWeight: 800 }} title="Eliminar comprobante">
                                    <X size={18}/>
                                </button>
                            </div>
                        ) : (
                            <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '2px dashed #d4af37', borderRadius: '1.5rem', padding: '2rem 1rem', cursor: isUploading ? 'not-allowed' : 'pointer', background: 'rgba(212, 175, 55, 0.05)', transition: 'all 0.2s', minHeight: '180px', textAlign: 'center' }} className="hover-scale">
                                <input type="file" accept="image/*" onChange={handleFileChange} disabled={isUploading} style={{ display: 'none' }} />
                                {isUploading ? (
                                    <>
                                        <RefreshCw size={36} className="spin" color="#d4af37" style={{ marginBottom: '1rem', animation: 'spin 1s linear infinite' }} />
                                        <span style={{ fontWeight: 800, color: '#d4af37', fontSize: '1rem' }}>Subiendo comprobante...</span>
                                    </>
                                ) : (
                                    <>
                                        <Upload size={36} color="#d4af37" style={{ marginBottom: '1rem' }} />
                                        <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: '0.95rem' }}>Haz clic para subir comprobante de pago</span>
                                        <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.5rem' }}>JPG, PNG (Máx 10MB)</span>
                                    </>
                                )}
                            </label>
                        )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
                        <button className="btn w-full" style={{ padding: '1rem', background: receiptUrl ? 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)' : 'rgba(255,255,255,0.08)', color: receiptUrl ? '#0b0f19' : 'rgba(255,255,255,0.3)', fontWeight: 900, borderRadius: '1.2rem', cursor: receiptUrl ? 'pointer' : 'not-allowed', border: 'none', transition: 'all 0.3s', boxShadow: receiptUrl ? '0 4px 15px rgba(212,175,55,0.3)' : 'none' }} onClick={() => submitPurchase()} disabled={!receiptUrl || isUploading}>
                            Confirmar Compra con Pago
                        </button>
                        
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            <button className="btn btn-secondary flex-grow" style={{ padding: '0.9rem', fontWeight: 800, borderRadius: '1.2rem' }} onClick={() => { setCheckoutModal(false); setReceiptUrl(null); }} disabled={isUploading}>
                                Cancelar
                            </button>
                            <button className="btn flex-grow" style={{ padding: '0.9rem', background: 'transparent', color: '#d4af37', border: '2px solid rgba(212, 175, 55, 0.3)', fontWeight: 800, borderRadius: '1.2rem', cursor: 'pointer', transition: 'all 0.3s' }} onClick={() => submitPurchase(null)} disabled={isUploading}>
                                Reservar y Validar Después
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}
        </>
    );
};

function Login() {
    const { login } = useAuth();
    const { notify } = useNotify();
    const navigate = useNavigate();
    const [form, setForm] = useState({ phone: '', password: '' });

    return (
        <div className="container" style={{ maxWidth: '420px', padding: '6rem 1rem' }}>
            <div className="card shadow-md fade-in glass" style={{ borderRadius:'2rem', padding:'3rem', border:'1px solid rgba(212,175,55,0.2)' }}>
                <h1 style={{ textAlign:'center', fontWeight:1000, color:'#f8fafc' }}>Portal <span style={{ color:'#d4af37' }}>VIP</span></h1>
                <form onSubmit={e => { e.preventDefault(); axios.post(`${API_URL}/auth/login`, form).then(r=>{ login(r.data); notify("Acceso autorizado. ¡Bienvenido a tu Club VIP!"); navigate(new URLSearchParams(window.location.search).get('redirectTo') || '/'); }).catch(()=>notify("Credenciales incorrectas","error")); }}
                   style={{ display:'flex', flexDirection:'column', gap:'1.3rem', marginTop:'2.5rem' }}>
                    <input required className="btn btn-secondary text-left" style={{ background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.08)' }} placeholder="Número de WhatsApp" onChange={e=>setForm({...form, phone:e.target.value})} />
                    <input required className="btn btn-secondary text-left" style={{ background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.08)' }} type="password" placeholder="Contraseña" onChange={e=>setForm({...form, password:e.target.value})} />
                    <button className="btn btn-primary lg-btn" style={{ background:'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', color:'#0b0f19', fontWeight:900, border:'none', boxShadow:'0 4px 15px rgba(212,175,55,0.3)' }}>Ingresar a la Consola</button>
                    <p style={{ textAlign:'center', opacity:0.8, color:'#94a3b8' }}>¿Nuevo por aquí? <Link to="/register" style={{ color:'#d4af37', fontWeight:800 }}>Regístrate como VIP</Link></p>
                </form>
            </div>
        </div>
    );
}

function Register() {
    const { notify } = useNotify();
    const navigate = useNavigate();
    const [role, setRole] = useState('user');
    const [form, setForm] = useState({ name: '', phone: '', password: '', identification: '' });

    return (
        <div className="container" style={{ maxWidth: '440px', padding: '5rem 1rem' }}>
            <div className="card shadow-md fade-in glass" style={{ borderRadius:'2rem', padding:'3rem', border:'1px solid rgba(212,175,55,0.2)' }}>
                <h1 style={{ textAlign:'center', fontWeight:1000, color:'#f8fafc' }}>Registro <span style={{ color:'#d4af37' }}>VIP</span></h1>
                <div className="tabs-mini" style={{ margin:'1.5rem 0', background:'rgba(255,255,255,0.05)', padding:'0.3rem', borderRadius:'1.2rem', display:'flex', gap:'0.2rem' }}>
                    <button type="button" onClick={() => setRole('user')} className={`tab-btn ${role==='user'?'active':''}`} style={{ flex:1, border:'none', borderRadius:'1rem', padding:'0.6rem', fontWeight:800, background:role==='user'?'#d4af37':'transparent', color:role==='user'?'#0b0f19':'#94a3b8', cursor:'pointer' }}>Miembro VIP</button>
                    <button type="button" onClick={() => setRole('admin')} className={`tab-btn ${role==='admin'?'active':''}`} style={{ flex:1, border:'none', borderRadius:'1rem', padding:'0.6rem', fontWeight:800, background:role==='admin'?'#d4af37':'transparent', color:role==='admin'?'#0b0f19':'#94a3b8', cursor:'pointer' }}>Organizador VIP</button>
                </div>
                <form onSubmit={e => { e.preventDefault(); axios.post(`${API_URL}/auth/register`, {...form, role}).then(()=>{notify("¡Tu membresía VIP ha sido creada exitosamente!");navigate('/login');}); }} style={{ display:'flex', flexDirection:'column', gap:'1.2rem' }}>
                    <input required className="btn btn-secondary text-left" style={{ background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.08)' }} placeholder="Tu nombre completo" onChange={e=>setForm({...form, name:e.target.value})} />
                    <input required className="btn btn-secondary text-left" style={{ background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.08)' }} placeholder="Número de WhatsApp" onChange={e=>setForm({...form, phone:e.target.value})} />
                    {role === 'admin' && <input className="btn btn-secondary text-left" style={{ background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.08)' }} placeholder="Código de Organizador VIP" onChange={e=>setForm({...form, identification:e.target.value})} />}
                    <input required className="btn btn-secondary text-left" style={{ background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.08)' }} type="password" placeholder="Crea tu clave de acceso" onChange={e=>setForm({...form, password:e.target.value})} />
                    <button className="btn btn-primary lg-btn" style={{ background:'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', color:'#0b0f19', fontWeight:900, border:'none', boxShadow:'0 4px 15px rgba(212,175,55,0.3)', marginTop:'1rem' }}>Crear Membresía VIP</button>
                </form>
            </div>
        </div>
    );
}

function UserPortal() {
    const { auth } = useAuth();
    const { notify } = useNotify();
    const [history, setHistory] = useState([]);
    const [uploadingTx, setUploadingTx] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [viewReceiptUrl, setViewReceiptUrl] = useState(null);

    const loadHistory = useCallback(() => {
        if (auth) {
            axios.get(`${API_URL}/user/history`, { headers: { Authorization: `Bearer ${auth.token}` } })
                .then(res => setHistory(res.data))
                .catch(() => setHistory([]));
        }
    }, [auth]);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    const handleUploadReceipt = async (e, txId) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            notify("Por favor, selecciona un archivo de imagen válido", "error");
            return;
        }
        
        setIsUploading(true);
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onloadend = async () => {
            try {
                const base64Data = reader.result;
                const res = await axios.post(`${API_URL}/upload`, { image: base64Data }, {
                    headers: { Authorization: `Bearer ${auth.token}` }
                });
                const finalUrl = res.data.url;
                
                await axios.put(`${API_URL}/transactions/${txId}/receipt`, { receiptUrl: finalUrl }, {
                    headers: { Authorization: `Bearer ${auth.token}` }
                });
                
                notify("Comprobante adjuntado exitosamente");
                setUploadingTx(null);
                loadHistory();
            } catch (err) {
                notify(err.response?.data?.error || "Error al subir comprobante", "error");
            } finally {
                setIsUploading(false);
            }
        };
    };

    return (
        <main className="container" style={{ padding: '5rem 1rem' }}>
            <h1 style={{ fontWeight:1000, fontSize:'3.2rem', color:'#f8fafc' }}>Mis Fichas & Sorteos <span style={{ color:'#d4af37' }}>VIP</span></h1>
            <div className="card shadow-md glass" style={{ marginTop:'4rem', padding:'3rem', borderRadius:'2.5rem', border:'1px solid rgba(212,175,55,0.2)' }}>
                <table className="data-table">
                    <thead>
                        <tr>
                            <th style={{ color:'#d4af37' }}>Sorteo VIP</th>
                            <th style={{ color:'#d4af37' }}>Mis Fichas</th>
                            <th style={{ color:'#d4af37' }}>Total Compra</th>
                            <th style={{ color:'#d4af37' }}>Comprobante</th>
                            <th style={{ color:'#d4af37' }}>Estado</th>
                        </tr>
                    </thead>
                    <tbody>
                        {Array.isArray(history) && history.map(h => (
                            <tr key={h._id}>
                                <td style={{ fontWeight:900, fontSize:'1.2rem', color:'#f8fafc' }}>{h.draw_title}</td>
                                <td style={{ color:'#f8fafc' }}>{h.items?.map(i => `${i.number}(x${i.quantity})`).join(', ')}</td>
                                <td style={{ color:'#d4af37', fontWeight:1000, fontSize:'1.2rem' }}>${(h.total_amount || 0).toFixed(2)}</td>
                                <td>
                                    {h.receipt_url ? (
                                        <button onClick={() => setViewReceiptUrl(h.receipt_url)} className="btn sm-btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', borderRadius: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(212,175,55,0.15)', color: '#d4af37', border: '1px solid rgba(212,175,55,0.3)', fontWeight: 800, cursor: 'pointer' }}>
                                            <Eye size={14}/> Ver
                                        </button>
                                    ) : h.status === 'pending' ? (
                                        <button onClick={() => setUploadingTx(h)} className="btn sm-btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', borderRadius: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(255,255,255,0.05)', color: '#d4af37', border: '1px solid rgba(212,175,55,0.3)', fontWeight: 800, cursor: 'pointer' }}>
                                            <Upload size={14}/> Subir Pago
                                        </button>
                                    ) : (
                                        <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>-</span>
                                    )}
                                </td>
                                <td><span className={`badge-status badge-${h.status}`} style={{ fontWeight:1000, padding:'0.5rem 1rem' }}>{h.status === 'confirmed' ? 'Verificado' : (h.status === 'void' ? 'Anulado' : 'Pendiente')}</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {uploadingTx && (
                <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.7)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                    <div className="card shadow-2xl fade-in" style={{ width:'400px', padding:'2.5rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', textAlign: 'center' }}>
                        <h3 style={{ fontSize: '1.6rem', fontWeight: 1000, color: '#f8fafc', marginBottom: '0.5rem' }}>Subir Comprobante</h3>
                        <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '2rem' }}>
                            Adjunta tu comprobante para el sorteo <strong>{uploadingTx.draw_title}</strong> por un total de <strong style={{ color:'#d4af37' }}>${(uploadingTx.total_amount || 0).toFixed(2)}</strong>.
                        </p>
                        
                        <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '2px dashed #d4af37', borderRadius: '1.5rem', padding: '2rem 1rem', cursor: isUploading ? 'not-allowed' : 'pointer', background: 'rgba(212, 175, 55, 0.05)', minHeight: '160px', textAlign: 'center' }} className="hover-scale">
                            <input type="file" accept="image/*" onChange={(e) => handleUploadReceipt(e, uploadingTx._id)} disabled={isUploading} style={{ display: 'none' }} />
                            {isUploading ? (
                                <>
                                    <RefreshCw size={32} className="spin" color="#d4af37" style={{ marginBottom: '0.8rem', animation: 'spin 1s linear infinite' }} />
                                    <span style={{ fontWeight: 800, color: '#d4af37', fontSize: '0.9rem' }}>Subiendo comprobante...</span>
                                </>
                            ) : (
                                <>
                                    <Upload size={32} color="#d4af37" style={{ marginBottom: '0.8rem' }} />
                                    <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: '0.85rem' }}>Seleccionar comprobante</span>
                                    <span style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.3rem' }}>JPG, PNG</span>
                                </>
                            )}
                        </label>
                        
                        <button className="btn btn-secondary w-full" style={{ marginTop: '1.5rem', padding: '0.8rem', borderRadius: '1rem', fontWeight: 800 }} onClick={() => setUploadingTx(null)} disabled={isUploading}>
                            Cancelar
                        </button>
                    </div>
                </div>
            )}

            {viewReceiptUrl && (
                <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.85)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }} onClick={() => setViewReceiptUrl(null)}>
                    <div style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%', display: 'flex', flexDirection: 'column', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => setViewReceiptUrl(null)} style={{ position: 'absolute', top: '-40px', right: '0', background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Cerrar">
                            <X size={20}/>
                        </button>
                        <img src={viewReceiptUrl} alt="Comprobante de Pago" style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain', borderRadius: '1rem', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }} />
                    </div>
                </div>
            )}
        </main>
    );
}

function AdminPortal() {
    const { auth } = useAuth();
    const { notify } = useNotify();
    const [draws, setDraws] = useState([]);
    const [trans, setTrans] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [selectedDrawView, setSelectedDrawView] = useState(null);
    const [confirmModal, setConfirmModal] = useState(null); 
    const [newDraw, setNewDraw] = useState({ title: '', type: 'raffle', startRange: '0000', endRange: '9999', price: 1.00, billsPerNumber: 20, endDate: '', visibility: 'public', selectionMode: 'user' });
    const [manualEntryModal, setManualEntryModal] = useState(null); // { draw, transactionId? } to show manual numbers allocation OR new entry
    const [assignItemsModal, setAssignItemsModal] = useState(null); // { transaction }
    const [summaryData, setSummaryData] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(false);
    
    // new manual user fields
    const [manualUser, setManualUser] = useState({ specialName: '', specialPhone: '', numberItems: [] });
    
    const [userSearch, setUserSearch] = useState('');
    const [foundUsers, setFoundUsers] = useState([]);
    const [resetPassModal, setResetPassModal] = useState(null); 
    const [newPass, setNewPass] = useState('');
    
    const [editUserModal, setEditUserModal] = useState(null);
    const [editUserData, setEditUserData] = useState({ name: '', phone: '' });
    const [viewReceiptUrl, setViewReceiptUrl] = useState(null);

    const load = async () => {
        const h = { Authorization: `Bearer ${auth.token}` };
        try {
            const d = await axios.get(`${API_URL}/admin/draws`, { headers: h });
            const t = await axios.get(`${API_URL}/admin/transactions`, { headers: h });
            if (Array.isArray(d.data)) setDraws(d.data);
            if (Array.isArray(t.data)) setTrans(t.data);
            
            const u = await axios.get(`${API_URL}/admin/users/search`, { headers: h });
            if (Array.isArray(u.data)) setFoundUsers(u.data);
        } catch(e) { console.error(e); }
    };

    const searchUsers = async (query) => {
        setUserSearch(query);
        try {
            const res = await axios.get(`${API_URL}/admin/users/search?q=${query}`, { headers: { Authorization: `Bearer ${auth.token}` } });
            if (Array.isArray(res.data)) setFoundUsers(res.data);
        } catch (e) { console.error(e); }
    };

    const handleResetPassword = async () => {
        if (!newPass) { notify("Ingresa la nueva contraseña", "error"); return; }
        try {
            await axios.post(`${API_URL}/admin/users/reset-password`, 
                { userId: resetPassModal.id, newPassword: newPass }, 
                { headers: { Authorization: `Bearer ${auth.token}` } }
            );
            notify("Contraseña restablecida");
            setResetPassModal(null);
            setNewPass('');
        } catch (err) {
            notify(err.response?.data?.error || "Error", "error");
        }
    };

    const handleEditUser = async () => {
        if (!editUserData.name || !editUserData.phone) { notify("Completa todos los campos", "error"); return; }
        try {
            await axios.put(`${API_URL}/admin/users/${editUserModal.id}`, editUserData, { headers: { Authorization: `Bearer ${auth.token}` } });
            notify("Usuario actualizado");
            setEditUserModal(null);
            setFoundUsers(foundUsers.map(u => u.id === editUserModal.id ? { ...u, name: editUserData.name, phone: editUserData.phone } : u));
        } catch (err) {
            notify(err.response?.data?.error || "Error", "error");
        }
    };

    const handleDeleteUser = async (userId) => {
        setConfirmModal({
            title: '¿Eliminar Usuario?',
            message: 'Esta acción no se puede deshacer y eliminará al usuario permanentemente.',
            onConfirm: async () => {
                try {
                    await axios.delete(`${API_URL}/admin/users/${userId}`, { headers: { Authorization: `Bearer ${auth.token}` } });
                    notify("Usuario eliminado");
                    setFoundUsers(foundUsers.filter(u => u.id !== userId));
                } catch (err) { notify(err.response?.data?.error || "Error", "error"); }
                setConfirmModal(null);
            }
        });
    };

    const openInspector = async (draw, tab = 'sales') => {
        const h = { Authorization: `Bearer ${auth.token}` };
        try {
            const resTickets = await axios.get(`${API_URL}/draws/${draw._id}/tickets`);
            const allTrans = await axios.get(`${API_URL}/admin/transactions`, { headers: h });
            const drawSales = Array.isArray(allTrans.data) ? allTrans.data.filter(t => t.draw_id === draw._id && t.status !== 'void') : [];
            setSelectedDrawView({ draw, tickets: resTickets.data, sales: drawSales, tab });
            if (tab === 'summary') {
                loadSummary(draw._id);
            }
        } catch(e) { console.error(e); }
    };

    const loadSummary = async (drawId) => {
        setSummaryLoading(true);
        try {
            const res = await axios.get(`${API_URL}/admin/summary/${drawId}`, { headers: { Authorization: `Bearer ${auth.token}` } });
            setSummaryData(res.data);
        } catch(e) { console.error(e); setSummaryData(null); }
        finally { setSummaryLoading(false); }
    };

    const confirmPay = async (id) => {
        setConfirmModal({
            title: '¿Validar Fichas?',
            message: '¿Confirmas que el pago de las fichas ha sido recibido correctamente?',
            onConfirm: async () => {
                try {
                    await axios.post(`${API_URL}/admin/confirm-payment`, { transactionId: id }, { headers: { Authorization: `Bearer ${auth.token}` } });
                    notify("Participación VIP confirmada"); load();
                    if (selectedDrawView) openInspector(selectedDrawView.draw, selectedDrawView.tab);
                } catch (e) { notify("Error al confirmar", "error"); }
                setConfirmModal(null);
            }
        });
    };

    const toggleVisibility = async (d) => {
        try {
            const newVis = d.visibility === 'public' ? 'private' : 'public';
            await axios.put(`${API_URL}/draws/${d._id}/visibility`, { visibility: newVis }, { headers: { Authorization: `Bearer ${auth.token}` } });
            notify(`Ahora es ${newVis === 'public' ? 'Pública' : 'Privada'}`);
            load();
        } catch (e) { notify("Error", "error"); }
    };

    const toggleSelectionMode = async (d) => {
        try {
            const newMode = d.selectionMode === 'manual' ? 'user' : 'manual';
            await axios.put(`${API_URL}/draws/${d._id}/selectionMode`, { selectionMode: newMode }, { headers: { Authorization: `Bearer ${auth.token}` } });
            notify(`Modo de Selección: ${newMode === 'manual' ? 'Manual' : 'Por Usuario'}`);
            load();
        } catch (e) { notify("Error", "error"); }
    };

    const voidPay = async (id) => {
        setConfirmModal({
            title: '¿Anular Participación VIP?',
            message: 'Esta acción liberará las fichas y marcará la transacción como anulada.',
            onConfirm: async () => {
                try {
                    await axios.post(`${API_URL}/admin/void-transaction`, { transactionId: id }, { headers: { Authorization: `Bearer ${auth.token}` } });
                    notify("Participación VIP anulada"); load();
                    if (selectedDrawView) openInspector(selectedDrawView.draw, selectedDrawView.tab);
                } catch (e) { notify(e.response?.data?.error || "Error", "error"); }
                setConfirmModal(null);
            }
        });
    };

    const copyLink = (code) => {
        navigator.clipboard.writeText(`${window.location.origin}/?code=${code}`);
        notify("Copiado");
    };

    const exportDrawSales = () => {
        if (!selectedDrawView || !selectedDrawView.sales) return;
        const dataForExcel = selectedDrawView.sales.map(s => {
            return {
                'Miembro VIP': s.user_name || 'Anónimo',
                'Contacto': s.user_phone || 'Sin número',
                'Total Pagado ($)': s.total_amount,
                'Fichas (Detalle)': Array.isArray(s.items) ? s.items.map(i => `${i.number}(x${i.quantity || 1})`).join(', ') : '',
                'Estado': s.status === 'confirmed' ? 'Pagado (Validado)' : (s.status === 'void' ? 'Anulado' : 'Pendiente')
            };
        });
        const ws = XLSX.utils.json_to_sheet(dataForExcel);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Participantes");
        XLSX.writeFile(wb, `Aportantes_${selectedDrawView.draw.title.replace(/\s+/g, '_')}.xlsx`);
    };

    const activeViewRef = React.useRef(null);
    useEffect(() => { activeViewRef.current = selectedDrawView; }, [selectedDrawView]);

    useEffect(() => { 
        if (!auth) return; 

        const fetchAll = async () => {
            try {
                const h = { Authorization: `Bearer ${auth.token}` };
                const [dRes, tRes] = await Promise.all([
                    axios.get(`${API_URL}/admin/draws`, { headers: h }),
                    axios.get(`${API_URL}/admin/transactions`, { headers: h })
                ]);
                
                const fetchedDraws = dRes.data;
                const fetchedTrans = tRes.data;
                
                if (Array.isArray(fetchedDraws)) setDraws(fetchedDraws);
                if (Array.isArray(fetchedTrans)) setTrans(fetchedTrans);
                
                const currentView = activeViewRef.current;
                if (currentView && currentView.draw) {
                    const resTickets = await axios.get(`${API_URL}/draws/${currentView.draw._id}/tickets`);
                    const updatedDraw = Array.isArray(fetchedDraws) ? (fetchedDraws.find(d => d._id === currentView.draw._id) || currentView.draw) : currentView.draw;
                    const drawSales = Array.isArray(fetchedTrans) ? fetchedTrans.filter(t => t.draw_id === currentView.draw._id && t.status !== 'void') : [];
                    
                    setSelectedDrawView(prev => {
                        if (!prev) return prev; 
                        return { ...prev, draw: updatedDraw, tickets: resTickets.data, sales: drawSales };
                    });
                }
            } catch(e) { console.error('Background sync failed:', e); }
        };

        fetchAll();
        const interval = setInterval(fetchAll, 4000); // Poll every 4s
        return () => clearInterval(interval);
    }, [auth]);

    return (
        <>
        <main className="container" style={{ padding: '4rem 1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5rem' }}>
                <h1 style={{ fontWeight: 1000, fontSize: '3.2rem', color: '#f8fafc', textShadow: '0 0 20px rgba(212,175,55,0.15)' }}>
                    Consola de <span style={{ color: '#d4af37' }}>Sorteos VIP</span>
                </h1>
                <button className="btn btn-primary lg-btn hover-scale" onClick={()=>setShowForm(true)} style={{ padding:'1rem 2.5rem', background:'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', border: 'none', fontWeight: 1000, borderRadius:'1.2rem', boxShadow: '0 4px 15px rgba(212,175,55,0.3)' }}><Plus size={24}/> Crear Sorteo VIP</button>
            </div>

            {showForm && (
                <div className="card shadow-2xl modal-form-inline fade-in" style={{ marginBottom:'5rem', padding:'3rem', borderRadius:'3rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)' }}>
                   <form onSubmit={e => { e.preventDefault(); axios.post(`${API_URL}/draws`, newDraw, { headers: { Authorization: `Bearer ${auth.token}` } }).then(()=>{notify("Publicado");setShowForm(false);load();}); }}
                     style={{ display:'grid', gridTemplateColumns:'repeat(2, 1fr)', gap:'2.5rem' }}>
                        <div style={{ gridColumn:'span 2' }}>
                           <label className="input-label" style={{ fontWeight:900, color: '#f8fafc' }}>Nombre del Sorteo VIP</label>
                           <input required className="btn btn-secondary text-left w-full shadow-inner text-white" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', color:'white' }} placeholder="Nombre descriptivo del sorteo VIP" onChange={e=>setNewDraw({...newDraw, title:e.target.value})} />
                        </div>
                        <div><label className="input-label" style={{ color: '#f8fafc' }}>Visibilidad</label>
                           <select className="btn btn-secondary w-full" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', color:'white' }} onChange={e=>setNewDraw({...newDraw, visibility:e.target.value})}>
                               <option value="public" style={{ background:'#131a26' }}>🌍 Público VIP</option><option value="private" style={{ background:'#131a26' }}>🔒 Privado VIP</option>
                           </select></div>
                        <div><label className="input-label" style={{ color: '#f8fafc' }}>Tipo de Sorteo VIP</label>
                           <select className="btn btn-secondary w-full" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', color:'white' }} onChange={e=>setNewDraw({...newDraw, type:e.target.value})}>
                               <option value="raffle" style={{ background:'#131a26' }}>Tómbola VIP</option><option value="lottery" style={{ background:'#131a26' }}>Jugada VIP</option>
                           </select></div>
                        <div><label className="input-label" style={{ color: '#f8fafc' }}>Selección de Fichas</label>
                           <select className="btn btn-secondary w-full" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', color:'white' }} onChange={e=>setNewDraw({...newDraw, selectionMode:e.target.value})}>
                               <option value="user" style={{ background:'#131a26' }}>Por el Usuario (Grilla)</option>
                               <option value="manual" style={{ background:'#131a26' }}>Manual (Tú los asignas)</option>
                           </select></div>
                        <div><label className="input-label" style={{ color: '#f8fafc' }}>Número Inicial</label>
                           <input type="number" className="btn btn-secondary text-left w-full text-white" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)' }} value={newDraw.startRange} onChange={e=>setNewDraw({...newDraw, startRange:e.target.value})} /></div>
                        <div><label className="input-label" style={{ color: '#f8fafc' }}>Número Final</label>
                           <input type="number" className="btn btn-secondary text-left w-full text-white" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)' }} value={newDraw.endRange} onChange={e=>setNewDraw({...newDraw, endRange:e.target.value})} /></div>
                        <div><label className="input-label" style={{ color: '#f8fafc' }}>Precio de Ficha ($)</label>
                           <input type="number" step="0.01" className="btn btn-secondary text-left w-full text-white" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)' }} onChange={e=>setNewDraw({...newDraw, price:parseFloat(e.target.value)})} /></div>
                        {newDraw.type === 'lottery' && <div><label className="input-label" style={{ color: '#f8fafc' }}>Stock p/ Ficha</label>
                           <input type="number" className="btn btn-secondary text-left w-full text-white" style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)' }} value={newDraw.billsPerNumber} onChange={e=>setNewDraw({...newDraw, billsPerNumber:parseInt(e.target.value)})} /></div>}
                        <div style={{ gridColumn:'span 2', display:'flex', gap:'2rem', marginTop:'2rem' }}>
                           <button className="btn btn-primary flex-grow lg-btn hover-scale" style={{ background:'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', border: 'none', fontWeight: 1000 }}>Publicar Sorteo VIP</button>
                           <button type="button" className="btn btn-secondary lg-btn" style={{ background:'rgba(255,255,255,0.05)', color: '#f8fafc', border:'1px solid rgba(255,255,255,0.1)' }} onClick={()=>setShowForm(false)}>Cerrar</button>
                        </div>
                   </form>
                </div>
            )}

            <div className="admin-grid" style={{ gap:'4rem' }}>
                <div className="card shadow-md" style={{ padding:'2.5rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.15)' }}>
                    <h3 className="section-title" style={{ color: '#d4af37', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Crown size={22}/> Sorteos VIP Activos</h3>
                    {draws.map(d => (
                        <div key={d._id} className="admin-list-item" style={{ borderBottom:'1px solid rgba(255,255,255,0.05)', padding:'1.5rem 0' }}>
                           <div><strong style={{ color: '#f8fafc', fontSize: '1.1rem' }}>{d.title}</strong>
                              <div className="item-meta" style={{ color: '#94a3b8', fontSize: '0.85rem', marginTop: '0.3rem' }}>
                                  {d.type === 'raffle' ? '👑 TÓMBOLA' : '💎 JUGADA'} | <span style={{ color: '#d4af37', fontWeight: 800 }}>${(d.price||0).toFixed(2)} por Ficha</span>
                                  <span style={{ marginLeft:'0.5rem', opacity:0.6, fontSize:'0.8rem' }}>
                                    (Modo: {d.selectionMode === 'manual' ? 'Manual' : 'Grilla'})
                                  </span>
                              </div>
                           </div>
                           <div style={{ display: 'flex', gap: '0.8rem' }}>
                               <button onClick={() => openInspector(d, 'sales')} className="btn icon-btn" style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', color:'#f8fafc' }} title="Inspector de Entradas"><Eye size={20}/></button>
                               <button onClick={() => copyLink(d.share_code)} className="btn icon-btn" style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', color:'#f8fafc' }} title="Copiar Link"><Share2 size={20}/></button>
                               <button onClick={() => toggleSelectionMode(d)} className="btn icon-btn" style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)' }} title={d.selectionMode === 'manual' ? 'Cambiar a Grilla' : 'Cambiar a Manual'}>
                                   {d.selectionMode === 'manual' ? <User size={20} color="#d4af37"/> : <Grid size={20} color="#a855f7"/>}
                               </button>
                               <button onClick={() => toggleVisibility(d)} className="btn icon-btn" style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)' }} title={d.visibility === 'public' ? 'Hacer Privado' : 'Hacer Público'}>
                                   {d.visibility === 'public' ? <Globe size={20} color="#d4af37"/> : <Lock size={20} color="#f59e0b"/>}
                               </button>
                               <button onClick={() => {
                                   setConfirmModal({
                                       title: '¿Eliminar Sorteo VIP?',
                                       message: `¿Estás seguro de eliminar el sorteo "${d.title}"? Solo podrás hacerlo si no hay ventas activas.`,
                                       onConfirm: async () => {
                                           try {
                                               await axios.delete(`${API_URL}/draws/${d._id}`, { headers: { Authorization:`Bearer ${auth.token}` }});
                                               notify("Sorteo VIP eliminado"); 
                                               load();
                                           } catch (e) { notify(e.response?.data?.error || "Error al eliminar", "error"); }
                                           setConfirmModal(null);
                                       }
                                   });
                               }} className="btn icon-btn" style={{ color:'#ef4444', background:'rgba(239,68,68,0.05)', border:'1px solid rgba(239,68,68,0.1)' }}><Trash2 size={20}/></button>
                           </div>
                        </div>
                    ))}
                </div>
                <div className="card shadow-md" style={{ padding:'2.5rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.15)' }}>
                    <h3 className="section-title" style={{ color: '#d4af37', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Coins size={22}/> Fichas por Validar</h3>
                    {trans.filter(x => x.status === 'pending').map(t => (
                        <div key={t._id} style={{ background:'rgba(212,175,55,0.05)', border:'1px solid rgba(212,175,55,0.15)', borderRadius:'1.5rem', padding:'1.5rem', marginBottom:'1rem' }}>
                           <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                              <div>
                                 <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '1.05rem' }}>{t.user_name}</div>
                                 <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                                     Sorteo: <strong style={{ color: '#f8fafc' }}>{t.draw_title || 'Sorteo'}</strong>
                                 </div>
                                 <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                                     Total: <strong style={{ color: '#d4af37' }}>${(t.total_amount || 0).toFixed(2)}</strong>
                                 </div>
                                 <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                     <a href={formatWaLink(t.user_phone)} target="_blank" rel="noreferrer" className="badge-status hover-scale" style={{ background: 'rgba(255,255,255,0.05)', color: '#d4af37', fontWeight: 800, fontSize: '0.8rem', padding: '0.3rem 0.8rem', textDecoration: 'none', border: '1px solid rgba(212,175,55,0.2)', borderRadius: '0.6rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                         WhatsApp
                                     </a>
                                     {t.receipt_url ? (
                                         <span className="badge-status" style={{ background: 'rgba(168,85,247,0.1)', color: '#c084fc', border: '1px solid rgba(168,85,247,0.3)', fontWeight: 800, fontSize: '0.8rem', padding: '0.3rem 0.8rem', borderRadius: '0.6rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                             📸 Comprobante Adjunto
                                         </span>
                                     ) : (
                                         <span className="badge-status" style={{ background: 'rgba(245,158,11,0.1)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.3)', fontWeight: 800, fontSize: '0.8rem', padding: '0.3rem 0.8rem', borderRadius: '0.6rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                             ⚠️ Pendiente de Pago
                                         </span>
                                     )}
                                 </div>
                              </div>
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                 {t.receipt_url && (
                                     <button onClick={() => setViewReceiptUrl(t.receipt_url)} className="btn sm-btn hover-scale" style={{ padding: '0.5rem 1rem', borderRadius: '1rem', background: 'rgba(168,85,247,0.2)', color: '#c084fc', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.4rem', border: '1px solid rgba(168,85,247,0.3)', cursor: 'pointer' }}>
                                         <Eye size={16}/> Ver
                                     </button>
                                 )}
                                 <button onClick={() => confirmPay(t._id)} className="btn btn-primary sm-btn hover-scale" style={{ background:'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', border: 'none', padding: '0.5rem 1rem', borderRadius: '1rem', fontWeight: 1000 }}>Confirmar Ficha VIP</button>
                              </div>
                           </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="card shadow-md" style={{ padding:'2.5rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.15)', marginTop:'4rem' }}>
                <h3 className="section-title" style={{ color: '#d4af37', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><User size={22}/> Gestión de Miembros VIP</h3>
                {auth.user.role !== 'superadmin' ? (
                    <div style={{ textAlign:'center', padding:'3rem 2rem', background:'#0b0f19', border:'1px solid rgba(255,255,255,0.05)', borderRadius:'1.5rem', color:'#94a3b8' }}>
                        <Lock size={36} style={{ margin:'0 auto 1rem', display:'block' }} color="#d4af37"/>
                        <p style={{ fontWeight:800, fontSize:'1rem', color:'#f8fafc' }}>
                            Solo el <strong style={{ color:'#d4af37' }}>Director General VIP</strong> puede gestionar miembros y cambiar privilegios.
                        </p>
                        <p style={{ fontSize:'0.82rem', marginTop:'0.5rem', color:'#94a3b8' }}>
                            Contacta al administrador de la plataforma para solicitar cambios de acceso.
                        </p>
                    </div>
                ) : (
                <>
                <div style={{ display:'flex', gap:'1rem', marginBottom:'2rem', flexWrap:'wrap' }}>
                    <input 
                        type="text" 
                        placeholder="Buscar miembro VIP por nombre o teléfono..." 
                        className="btn btn-secondary text-left text-white"
                        style={{ flex:1, minWidth:'220px', background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', color:'white' }}
                        value={userSearch}
                        onChange={(e) => searchUsers(e.target.value)}
                    />
                </div>
                <div className="data-table-wrapper" style={{ overflowX:'auto' }}>
                    <table className="data-table">
                        <thead>
                            <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                                <th style={{ color: '#94a3b8' }}>Nombre</th>
                                <th style={{ color: '#94a3b8' }}>Teléfono</th>
                                <th style={{ color: '#94a3b8' }}>Rol VIP</th>
                                <th style={{ color: '#94a3b8' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {foundUsers.map(u => (
                                <tr key={u.id} style={{ borderBottom:'1px solid rgba(255,255,255,0.02)' }}>
                                    <td style={{ fontWeight:800, color:'#f8fafc' }}>{u.name}</td>
                                    <td><a href={formatWaLink(u.phone)} target="_blank" rel="noreferrer" style={{ color:'#d4af37', textDecoration:'underline' }}>{u.phone}</a></td>
                                    <td>
                                        <select
                                            value={u.role || 'user'}
                                            onChange={async (e) => {
                                                const newRole = e.target.value;
                                                try {
                                                    await axios.patch(`${API_URL}/admin/users/${u.id}/role`, { role: newRole }, { headers: { Authorization: `Bearer ${auth.token}` } });
                                                    notify(`Rol de ${u.name} actualizado a "${newRole}"`);
                                                    searchUsers(userSearch);
                                                } catch(err) { notify(err.response?.data?.error || 'Error al cambiar rol', 'error'); }
                                            }}
                                            style={{
                                                padding:'0.4rem 0.8rem', borderRadius:'0.8rem', border:'1px solid rgba(212,175,55,0.3)',
                                                fontWeight:800, fontSize:'0.8rem', cursor:'pointer',
                                                background: '#0b0f19',
                                                color: u.role==='superadmin' ? '#d4af37' : u.role==='admin' ? '#c084fc' : '#94a3b8'
                                            }}
                                        >
                                            <option value="user" style={{ background:'#131a26', color:'#94a3b8' }}>👤 Miembro VIP</option>
                                            <option value="admin" style={{ background:'#131a26', color:'#c084fc' }}>📁 Organizador VIP</option>
                                            <option value="superadmin" style={{ background:'#131a26', color:'#d4af37' }}>⚙️ Director General</option>
                                        </select>
                                    </td>
                                    <td>
                                        <div style={{ display:'flex', gap:'0.5rem' }}>
                                            <button 
                                                onClick={() => { setEditUserModal(u); setEditUserData({ name: u.name, phone: u.phone }); }} 
                                                className="btn btn-secondary sm-btn hover-scale" 
                                                style={{ padding:'0.5rem 1rem', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', color:'#f8fafc' }}
                                            >
                                                <Edit2 size={16} style={{ marginRight:'0.5rem' }}/> Editar
                                            </button>
                                            <button 
                                                onClick={() => setResetPassModal(u)} 
                                                className="btn btn-primary sm-btn hover-scale" 
                                                style={{ background:'#d97706', borderColor:'#d97706', color:'white', padding:'0.5rem 1rem' }}
                                            >
                                                <Lock size={16} style={{ marginRight:'0.5rem' }}/> Clave
                                            </button>
                                            <button 
                                                onClick={() => handleDeleteUser(u.id)} 
                                                className="btn btn-primary sm-btn hover-scale" 
                                                style={{ background:'#dc2626', borderColor:'#dc2626', color:'white', padding:'0.5rem 1rem' }}
                                            >
                                                <Trash2 size={16} style={{ marginRight:'0.5rem' }}/> Eliminar
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                </>
                )}
            </div>

        </main>
        {confirmModal && (
            <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.8)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'400px', padding:'3rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', textAlign: 'center' }}>
                    <div style={{ background: 'rgba(212,175,55,0.1)', color: '#d4af37', width: '60px', height: '60px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border:'1px solid rgba(212,175,55,0.2)' }}>
                        <Bell size={32} />
                    </div>
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 1000, color: '#f8fafc', marginBottom: '1rem', letterSpacing: '-0.5px' }}>{confirmModal.title}</h3>
                    <p style={{ color: '#94a3b8', fontSize: '1.1rem', lineHeight: 1.6, marginBottom: '2.5rem' }}>{confirmModal.message}</p>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-secondary flex-grow" style={{ padding: '1rem', fontWeight: 800, borderRadius: '1.2rem', background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.1)' }} onClick={() => setConfirmModal(null)}>Cancelar</button>
                        <button className="btn flex-grow" style={{ padding: '1rem', background: 'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', fontWeight: 1000, borderRadius: '1.2rem', border: 'none' }} onClick={confirmModal.onConfirm}>Confirmar Acción</button>
                    </div>
                </div>
            </div>
        )}

        {resetPassModal && (
            <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.8)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'400px', padding:'3rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', textAlign: 'center' }}>
                    <div style={{ background: 'rgba(245,158,11,0.1)', color: '#fbbf24', width: '60px', height: '60px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border:'1px solid rgba(245,158,11,0.2)' }}>
                        <Lock size={32} />
                    </div>
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 1000, color: '#f8fafc', marginBottom: '1rem', letterSpacing: '-0.5px' }}>Restablecer Clave</h3>
                    <p style={{ color: '#94a3b8', fontSize: '1.1rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                        Miembro: <strong style={{ color:'#f8fafc' }}>{resetPassModal.name}</strong><br/>
                        Teléfono: <strong style={{ color:'#f8fafc' }}>{resetPassModal.phone}</strong>
                    </p>
                    <input 
                        type="password" 
                        placeholder="Nueva Contraseña" 
                        className="btn btn-secondary text-left w-full shadow-inner text-white" 
                        style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', marginBottom:'2rem', padding:'1rem' }}
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-secondary flex-grow" style={{ padding: '1rem', fontWeight: 800, borderRadius: '1.2rem', background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.1)' }} onClick={() => { setResetPassModal(null); setNewPass(''); }}>Cancelar</button>
                        <button className="btn flex-grow" style={{ padding: '1rem', background: 'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', fontWeight: 1000, borderRadius: '1.2rem', border: 'none' }} onClick={handleResetPassword}>Guardar</button>
                    </div>
                </div>
            </div>
        )}

        {editUserModal && (
            <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.8)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'400px', padding:'3rem', borderRadius:'2.5rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', textAlign: 'center' }}>
                    <div style={{ background: 'rgba(168,85,247,0.1)', color: '#c084fc', width: '60px', height: '60px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border:'1px solid rgba(168,85,247,0.2)' }}>
                        <Edit2 size={32} />
                    </div>
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 1000, color: '#f8fafc', marginBottom: '2rem', letterSpacing: '-0.5px' }}>Editar Miembro VIP</h3>
                    
                    <div style={{ display:'flex', flexDirection:'column', gap:'1rem', marginBottom:'2rem' }}>
                        <input 
                            type="text" 
                            placeholder="Nombre" 
                            className="btn btn-secondary text-left w-full shadow-inner text-white" 
                            style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', padding:'1rem' }}
                            value={editUserData.name}
                            onChange={(e) => setEditUserData({...editUserData, name: e.target.value})}
                        />
                        <input 
                            type="text" 
                            placeholder="Teléfono" 
                            className="btn btn-secondary text-left w-full shadow-inner text-white" 
                            style={{ background:'#0b0f19', border:'1px solid rgba(212,175,55,0.3)', padding:'1rem' }}
                            value={editUserData.phone}
                            onChange={(e) => setEditUserData({...editUserData, phone: e.target.value})}
                        />
                    </div>
                    
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-secondary flex-grow" style={{ padding: '1rem', fontWeight: 800, borderRadius: '1.2rem', background:'rgba(255,255,255,0.05)', color:'#f8fafc', border:'1px solid rgba(255,255,255,0.1)' }} onClick={() => setEditUserModal(null)}>Cancelar</button>
                        <button className="btn flex-grow" style={{ padding: '1rem', background: 'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', fontWeight: 1000, borderRadius: '1.2rem', border: 'none' }} onClick={handleEditUser}>Guardar</button>
                    </div>
                </div>
            </div>
        )}

        {selectedDrawView && (
            <div className="modal-overlay" style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: 5000, background:'rgba(0,0,0,0.8)', backdropFilter:'blur(5px)' }}>
                <div className="card shadow-2xl modal-full fade-in" style={{ borderRadius:'3.5rem', border:'3px solid rgba(212,175,55,0.3)', background:'#131a26', color:'#f8fafc' }}>
                    <div className="modal-header">
                       <h2 style={{ fontWeight:1000, fontSize:'2.5rem', color:'#d4af37' }}>{selectedDrawView.draw.title}</h2>
                       <button onClick={()=>setSelectedDrawView(null)} className="circular-btn" style={{ background:'rgba(255,255,255,0.05)', color:'white', border:'1px solid rgba(255,255,255,0.1)' }}><X size={30}/></button>
                    </div>
                    <div className="modal-tabs" style={{ background: '#0b0f19', padding: '0.4rem', borderRadius: '1.5rem', border: '1px solid rgba(255,255,255,0.05)', display: 'inline-flex', gap: '0.5rem', marginBottom: '2rem', marginLeft: '3rem' }}>
                       <button onClick={() => openInspector(selectedDrawView.draw, 'sales')} className={`modal-tab ${selectedDrawView.tab === 'sales'?'active':''}`} style={{ background: selectedDrawView.tab === 'sales' ? '#d4af37' : 'transparent', color: selectedDrawView.tab === 'sales' ? '#0b0f19' : '#94a3b8', border: 'none', padding: '0.8rem 1.8rem', borderRadius: '1.2rem', fontWeight: 1000, cursor: 'pointer', transition: 'all 0.3s' }}>PARTICIPANTES VIP</button>
                       <button onClick={() => openInspector(selectedDrawView.draw, 'map')} className={`modal-tab ${selectedDrawView.tab === 'map'?'active':''}`} style={{ background: selectedDrawView.tab === 'map' ? '#d4af37' : 'transparent', color: selectedDrawView.tab === 'map' ? '#0b0f19' : '#94a3b8', border: 'none', padding: '0.8rem 1.8rem', borderRadius: '1.2rem', fontWeight: 1000, cursor: 'pointer', transition: 'all 0.3s' }}>FICHAS RESERVADAS</button>
                       <button onClick={() => openInspector(selectedDrawView.draw, 'summary')} className={`modal-tab ${selectedDrawView.tab === 'summary'?'active':''}`} style={{ background: selectedDrawView.tab === 'summary' ? '#d4af37' : 'transparent', color: selectedDrawView.tab === 'summary' ? '#0b0f19' : '#94a3b8', border: 'none', padding: '0.8rem 1.8rem', borderRadius: '1.2rem', fontWeight: 1000, cursor: 'pointer', transition: 'all 0.3s' }}>📊 BALANCE VIP</button>
                    </div>
                    <div className="modal-body" style={{ padding:'3rem' }}>
                        {selectedDrawView.tab === 'sales' ? (
                            <div>
                                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem' }}>
                                    <h3 style={{ fontWeight:900, fontSize:'1.5rem', color:'#f8fafc' }}>Lista de Participantes VIP</h3>
                                    <div style={{ display:'flex', gap:'1rem' }}>
                                        <button onClick={() => { setManualEntryModal({ draw: selectedDrawView.draw }); setManualUser({specialName:'', specialPhone:'', numberItems:[]}); }} className="btn hover-scale" style={{ background:'linear-gradient(135deg, #d4af37, #b8860b)', color:'#0b0f19', border:'none', padding:'0.8rem 1.5rem', borderRadius:'1.2rem', cursor:'pointer', fontWeight: 1000, display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <Plus size={20}/> Reserva Manual VIP
                                        </button>
                                        <button onClick={exportDrawSales} className="btn hover-scale" style={{ background:'rgba(168,85,247,0.1)', border:'1px solid rgba(168,85,247,0.3)', color:'#c084fc', padding:'0.8rem 1.5rem', borderRadius:'1.2rem', cursor:'pointer', fontWeight: 900, display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <Download size={20}/> Exportar Excel
                                        </button>
                                    </div>
                                </div>
                                <table className="data-table" style={{ background: '#131a26' }}>
                                    <thead style={{ background: '#0b0f19' }}><tr><th style={{ color: '#d4af37' }}>Participante VIP</th><th style={{ color: '#d4af37' }}>Contacto</th><th style={{ color: '#d4af37' }}>Fichas</th><th style={{ color: '#d4af37' }}>Total</th><th style={{ color: '#d4af37' }}>Comprobante</th><th style={{ color: '#d4af37' }}>Estado</th><th style={{ color: '#d4af37' }}>Acción</th></tr></thead>
                                    <tbody>
                                        {selectedDrawView.sales?.map(s => (
                                            <tr key={s._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                <td style={{ fontWeight:800, color:'#f8fafc' }}>{s.user_name}</td>
                                                <td><a href={formatWaLink(s.user_phone)} target="_blank" rel="noreferrer" style={{ color:'#c084fc', textDecoration:'underline', fontWeight: 800 }}>{s.user_phone}</a></td>
                                                <td style={{ color:'#d4af37', fontWeight: 800 }}>
                                                    {Array.isArray(s.items) && s.items.length > 0 ? s.items.map(i => String(i.number).padStart(String(selectedDrawView.draw.end_range || 10).length, '0')).join(', ') : (
                                                        <button type="button" onClick={() => { setAssignItemsModal(s); setManualUser({ ...manualUser, numberItems: [] }); }} className="btn sm-btn hover-scale" style={{color:'#d4af37', fontWeight:800, background:'rgba(212,175,55,0.1)', border:'1px solid rgba(212,175,55,0.3)', padding:'0.3rem 0.8rem', borderRadius:'0.8rem', cursor:'pointer' }}>
                                                            Asignar {s.requestedQuantity} fichas
                                                        </button>
                                                    )}
                                                </td>
                                                <td style={{ color:'#f8fafc', fontWeight: 900 }}>${(s.total_amount || 0).toFixed(2)}</td>
                                                <td>
                                                    {s.receipt_url ? (
                                                        <button onClick={() => setViewReceiptUrl(s.receipt_url)} className="btn sm-btn hover-scale" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', borderRadius: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(168,85,247,0.1)', color: '#c084fc', border: '1px solid rgba(168,85,247,0.3)', fontWeight: 800, cursor: 'pointer' }}>
                                                            <Eye size={14}/> Ver
                                                        </button>
                                                    ) : (
                                                        <span style={{ color: '#64748b', fontSize: '0.85rem' }}>-</span>
                                                    )}
                                                </td>
                                                <td>
                                                    <span className={`badge-status badge-${s.status}`} style={{
                                                        background: s.status === 'confirmed' ? 'rgba(16,185,129,0.1)' : s.status === 'void' ? 'rgba(220,38,38,0.1)' : 'rgba(245,158,11,0.1)',
                                                        color: s.status === 'confirmed' ? '#10b981' : s.status === 'void' ? '#ef4444' : '#fbbf24',
                                                        border: `1px solid ${s.status === 'confirmed' ? 'rgba(16,185,129,0.3)' : s.status === 'void' ? 'rgba(220,38,38,0.3)' : 'rgba(245,158,11,0.3)'}`,
                                                        padding: '0.3rem 0.6rem', borderRadius: '0.6rem', fontWeight: 800, fontSize: '0.8rem'
                                                    }}>
                                                        {s.status === 'confirmed' ? 'Pagado VIP' : (s.status === 'void' ? 'Anulado' : 'Pendiente')}
                                                    </span>
                                                    {s.is_manual && <span style={{fontSize:'0.7rem', display:'block', color:'#d4af37', fontWeight:800, marginTop:'0.2rem'}}>Reserva VIP</span>}
                                                </td>
                                                <td>
                                                    {s.status !== 'void' && (
                                                        <div style={{display:'flex', gap:'0.2rem'}}>
                                                            <button onClick={() => voidPay(s._id)} className="btn icon-btn" style={{ color: '#ef4444', padding: '0.4rem' }} title="Anular Participación">
                                                                <Trash2 size={18}/>
                                                            </button>
                                                            {(selectedDrawView.draw.selectionMode === 'manual' || s.is_manual || !s.items || s.items.length === 0) && s.status !== 'void' && (
                                                                <button onClick={() => { setAssignItemsModal(s); setManualUser({ ...manualUser, numberItems: s.items ? [...s.items] : [] }); }} className="btn icon-btn" style={{ color: '#3b82f6', padding: '0.4rem' }} title={s.items?.length > 0 ? "Cambiar Números" : "Asignar Números"}>
                                                                    <RefreshCw size={18}/>
                                                                </button>
                                                            )}
                                                            {s.status === 'pending' && (
                                                                <button onClick={() => confirmPay(s._id)} className="btn icon-btn" style={{ color: '#10b981', padding: '0.4rem' }} title="Validar Pago">
                                                                    <Check size={18}/>
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : selectedDrawView.tab === 'map' ? (
                            <div className="number-grid-fixed" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '0.8rem' }}>
                                {selectedDrawView.tickets?.map(t => {
                                     const sold = t.available_bills === 0 || t.status === 'sold';
                                     const p = (selectedDrawView.draw.end_range || 10).toString().length;
                                     return (
                                         <div key={t.number} className={`number-item small ${sold ? 'disabled' : ''}`} style={{
                                             width:'80px', height:'80px', borderRadius:'1.5rem',
                                             background: sold ? 'rgba(255,255,255,0.02)' : 'rgba(212,175,55,0.05)',
                                             border: sold ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(212,175,55,0.2)',
                                             color: sold ? '#64748b' : '#d4af37',
                                             display: 'flex', alignItems: 'center', justifyContent: 'center',
                                             boxShadow: sold ? 'none' : '0 0 10px rgba(212,175,55,0.1)'
                                         }}>
                                             <span style={{ fontSize:'1.5rem', fontWeight:1000 }}>{t.number.toString().padStart(p, '0')}</span>
                                         </div>
                                     );
                                })}
                            </div>
                        ) : (
                            /* RESUMEN tab */
                            summaryLoading ? (
                                <div style={{ textAlign:'center', padding:'5rem', color:'#94a3b8' }}>
                                    <div className="pulse-heart"><span style={{ fontSize:'3rem' }}>📊</span></div>
                                    <p style={{ marginTop:'2rem', fontWeight:700 }}>Calculando balance VIP...</p>
                                </div>
                            ) : !summaryData ? (
                                <div style={{ textAlign:'center', padding:'5rem', color:'#64748b' }}>No hay datos disponibles.</div>
                            ) : (
                                <div style={{ display:'flex', flexDirection:'column', gap:'2.5rem' }}>
                                    {/* KPI Cards */}
                                    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:'1.5rem' }}>
                                        <div style={{ background:'#0b0f19', borderRadius:'1.5rem', padding:'1.5rem', border:'1px solid rgba(16,185,129,0.3)', boxShadow: '0 4px 20px rgba(16,185,129,0.05)' }}>
                                            <div style={{ fontSize:'0.8rem', fontWeight:900, color:'#10b981', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'0.5rem' }}>💰 Total Recaudado</div>
                                            <div style={{ fontSize:'2.2rem', fontWeight:1000, color:'#10b981' }}>${(summaryData.totals.totalCollected||0).toFixed(2)}</div>
                                            <div style={{ fontSize:'0.8rem', color:'#64748b', marginTop:'0.3rem' }}>{summaryData.totals.confirmedTransactions} reservas confirmadas</div>
                                        </div>
                                        <div style={{ background:'#0b0f19', borderRadius:'1.5rem', padding:'1.5rem', border:'1px solid rgba(245,158,11,0.3)', boxShadow: '0 4px 20px rgba(245,158,11,0.05)' }}>
                                            <div style={{ fontSize:'0.8rem', fontWeight:900, color:'#fbbf24', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'0.5rem' }}>⏳ Monto Pendiente</div>
                                            <div style={{ fontSize:'2.2rem', fontWeight:1000, color:'#fbbf24' }}>${(summaryData.totals.pendingAmount||0).toFixed(2)}</div>
                                            <div style={{ fontSize:'0.8rem', color:'#64748b', marginTop:'0.3rem' }}>{summaryData.totals.pendingTransactions} por verificar</div>
                                        </div>
                                        <div style={{ background:'#0b0f19', borderRadius:'1.5rem', padding:'1.5rem', border:'1px solid rgba(212,175,55,0.3)', boxShadow: '0 4px 20px rgba(212,175,55,0.05)' }}>
                                            <div style={{ fontSize:'0.8rem', fontWeight:900, color:'#d4af37', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'0.5rem' }}>👥 Participantes VIP</div>
                                            <div style={{ fontSize:'2.2rem', fontWeight:1000, color:'#d4af37' }}>{summaryData.totals.uniqueBenefactors}</div>
                                            <div style={{ fontSize:'0.8rem', color:'#64748b', marginTop:'0.3rem' }}>miembros distintos</div>
                                        </div>
                                        <div style={{ background:'#0b0f19', borderRadius:'1.5rem', padding:'1.5rem', border:'1px solid rgba(168,85,247,0.3)', boxShadow: '0 4px 20px rgba(168,85,247,0.05)' }}>
                                            <div style={{ fontSize:'0.8rem', fontWeight:900, color:'#c084fc', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'0.5rem' }}>📋 Fichas Emitidas</div>
                                            <div style={{ fontSize:'2.2rem', fontWeight:1000, color:'#c084fc' }}>{summaryData.totals.totalTransactions}</div>
                                            <div style={{ fontSize:'0.8rem', color:'#64748b', marginTop:'0.3rem' }}>transacciones activas</div>
                                        </div>
                                    </div>

                                    {/* Progress bar */}
                                    {(summaryData.totals.totalCollected + summaryData.totals.pendingAmount) > 0 && (
                                         <div style={{ background:'#0b0f19', borderRadius:'1.5rem', padding:'1.5rem', border:'1px solid rgba(255,255,255,0.05)' }}>
                                             <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'0.8rem', fontWeight:800, fontSize:'0.9rem' }}>
                                                 <span style={{ color:'#10b981' }}>Recaudado: ${(summaryData.totals.totalCollected||0).toFixed(2)}</span>
                                                 <span style={{ color:'#fbbf24' }}>Pendiente: ${(summaryData.totals.pendingAmount||0).toFixed(2)}</span>
                                             </div>
                                             <div style={{ height:'12px', background:'rgba(255,255,255,0.05)', borderRadius:'100px', overflow:'hidden' }}>
                                                 <div style={{
                                                     height:'100%',
                                                     width: `${Math.min(100, (summaryData.totals.totalCollected / (summaryData.totals.totalCollected + summaryData.totals.pendingAmount)) * 100)}%`,
                                                     background:'linear-gradient(90deg, #b8860b, #d4af37)',
                                                     borderRadius:'100px',
                                                     transition:'width 0.8s ease'
                                                 }}/>
                                             </div>
                                         </div>
                                    )}

                                     {/* Table by benefactor */}
                                     <div>
                                         <h4 style={{ fontWeight:900, fontSize:'1.1rem', color:'#d4af37', marginBottom:'1rem', display:'flex', alignItems:'center', gap:'0.5rem' }}>
                                             📑 Detalle por Participante VIP (Miembro)
                                         </h4>
                                         <div style={{ overflowX:'auto', borderRadius:'1.5rem', border:'1px solid rgba(212,175,55,0.2)' }}>
                                             <table className="data-table" style={{ margin:0, background: '#131a26' }}>
                                                 <thead style={{ background: '#0b0f19' }}>
                                                     <tr>
                                                         <th style={{ color: '#d4af37' }}>#</th>
                                                         <th style={{ color: '#d4af37' }}>Participante VIP</th>
                                                         <th style={{ color: '#d4af37' }}>Contacto</th>
                                                         <th style={{ textAlign:'center', color: '#d4af37' }}>Fichas Pagadas</th>
                                                         <th style={{ textAlign:'center', color: '#d4af37' }}>Fichas Pendientes</th>
                                                         <th style={{ textAlign:'right', color: '#d4af37' }}>Monto Pagado</th>
                                                         <th style={{ textAlign:'right', color: '#d4af37' }}>Monto Pendiente</th>
                                                         <th style={{ textAlign:'center', color: '#d4af37' }}>Estado</th>
                                                     </tr>
                                                 </thead>
                                                 <tbody>
                                                     {summaryData.byBenefactor.map((b, idx) => (
                                                         <tr key={b.name} style={{ background: b.hasPending ? 'rgba(245,158,11,0.05)' : 'transparent', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                             <td style={{ color:'#64748b', fontWeight:700, fontSize:'0.85rem' }}>{idx+1}</td>
                                                             <td style={{ fontWeight:900, color:'#f8fafc' }}>{b.name}</td>
                                                             <td>
                                                                 {b.phone ? (
                                                                     <a href={formatWaLink(b.phone)} target="_blank" rel="noreferrer" style={{ color:'#c084fc', fontWeight:800, textDecoration:'none', display:'flex', alignItems:'center', gap:'0.3rem' }}>
                                                                         <Phone size={13}/> {b.phone}
                                                                     </a>
                                                                 ) : <span style={{ color:'#64748b', fontSize:'0.85rem' }}>—</span>}
                                                             </td>
                                                             <td style={{ textAlign:'center' }}>
                                                                 <span style={{ background:'rgba(16,185,129,0.1)', color:'#10b981', fontWeight:900, padding:'0.25rem 0.7rem', borderRadius:'0.8rem', fontSize:'0.9rem', border: '1px solid rgba(16,185,129,0.2)' }}>{b.paidCupos}</span>
                                                             </td>
                                                             <td style={{ textAlign:'center' }}>
                                                                 {b.pendingCupos > 0 ? (
                                                                     <span style={{ background:'rgba(245,158,11,0.1)', color:'#fbbf24', fontWeight:900, padding:'0.25rem 0.7rem', borderRadius:'0.8rem', fontSize:'0.9rem', border: '1px solid rgba(245,158,11,0.2)' }}>{b.pendingCupos}</span>
                                                                 ) : <span style={{ color:'#64748b', fontSize:'0.85rem' }}>—</span>}
                                                             </td>
                                                             <td style={{ textAlign:'right', fontWeight:900, color:'#10b981', fontSize:'1rem' }}>${(b.paidAmount||0).toFixed(2)}</td>
                                                             <td style={{ textAlign:'right', fontWeight:800, color: b.pendingAmount > 0 ? '#fbbf24' : '#64748b', fontSize:'0.95rem' }}>
                                                                 {b.pendingAmount > 0 ? `$${b.pendingAmount.toFixed(2)}` : '—'}
                                                             </td>
                                                             <td style={{ textAlign:'center' }}>
                                                                 {b.hasPending ? (
                                                                     <span style={{ background:'rgba(245,158,11,0.1)', color:'#fbbf24', fontWeight:800, padding:'0.25rem 0.7rem', borderRadius:'1rem', fontSize:'0.75rem', border: '1px solid rgba(245,158,11,0.2)' }}>⏳ Pendiente</span>
                                                                 ) : (
                                                                     <span style={{ background:'rgba(16,185,129,0.1)', color:'#10b981', fontWeight:800, padding:'0.25rem 0.7rem', borderRadius:'1rem', fontSize:'0.75rem', border: '1px solid rgba(16,185,129,0.2)' }}>✅ Pagado</span>
                                                                 )}
                                                             </td>
                                                         </tr>
                                                     ))}
                                                 </tbody>
                                                 <tfoot>
                                                     <tr style={{ background:'#0b0f19', fontWeight:1000 }}>
                                                         <td colSpan={3} style={{ fontWeight:900, color:'#d4af37', padding:'1rem' }}>TOTALES</td>
                                                         <td style={{ textAlign:'center', color:'#10b981', fontWeight:900 }}>
                                                             {summaryData.byBenefactor.reduce((a,b) => a + b.paidCupos, 0)}
                                                         </td>
                                                         <td style={{ textAlign:'center', color:'#fbbf24', fontWeight:900 }}>
                                                             {summaryData.byBenefactor.reduce((a,b) => a + b.pendingCupos, 0) || '—'}
                                                         </td>
                                                         <td style={{ textAlign:'right', color:'#10b981', fontWeight:1000, fontSize:'1.1rem' }}>
                                                             ${(summaryData.totals.totalCollected||0).toFixed(2)}
                                                         </td>
                                                         <td style={{ textAlign:'right', color:'#fbbf24', fontWeight:900 }}>
                                                             ${(summaryData.totals.pendingAmount||0).toFixed(2)}
                                                         </td>
                                                         <td/>
                                                     </tr>
                                                 </tfoot>
                                             </table>
                                         </div>
                                     </div>
                                 </div>
                             )
                        )}
                    </div>
                </div>
            </div>
        )}

        {manualEntryModal && (
            <div className="modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 10000, background:'rgba(0,0,0,0.8)', backdropFilter:'blur(5px)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'600px', padding:'3.5rem', borderRadius:'3rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'2rem' }}>
                        <h3 style={{ fontSize:'2rem', fontWeight:1000, color:'#d4af37' }}>Reserva Manual VIP</h3>
                        <button type="button" onClick={() => { setManualEntryModal(null); setManualUser({specialName:'', specialPhone:'', numberItems:[]}); }} className="circular-btn" style={{ background:'rgba(255,255,255,0.05)', color:'white', border:'none' }}><X size={24}/></button>
                    </div>
                    <form onSubmit={e => {
                        e.preventDefault();
                        if (manualUser.numberItems.length === 0) { notify("Debes seleccionar números","error"); return; }
                        axios.post(`${API_URL}/admin/manual-purchase`, { drawId: manualEntryModal.draw._id, numberItems: manualUser.numberItems, specialName: manualUser.specialName, specialPhone: manualUser.specialPhone }, { headers: { Authorization: `Bearer ${auth.token}` }})
                        .then(() => { notify("Reserva manual registrada"); setManualEntryModal(null); setManualUser({specialName:'', specialPhone:'', numberItems:[]}); load(); if(selectedDrawView) openInspector(selectedDrawView.draw, 'sales'); })
                        .catch(err => notify(err.response?.data?.error || "Error al registrar", "error"));
                    }}>
                        <div style={{ display:'grid', gap:'1.5rem', marginBottom:'2.5rem' }}>
                            <div>
                                <label className="input-label" style={{fontWeight:800, color: '#94a3b8'}}>Nombre del Miembro VIP</label>
                                <input required className="btn text-left w-full text-white" placeholder="Ej. Juan Pérez" style={{ background: '#0b0f19', border: '1px solid rgba(212,175,55,0.3)', padding: '1rem', borderRadius: '1rem' }} value={manualUser.specialName} onChange={e=>setManualUser({...manualUser, specialName:e.target.value})} />
                            </div>
                            <div>
                                <label className="input-label" style={{fontWeight:800, color: '#94a3b8'}}>Celular</label>
                                <input required className="btn text-left w-full text-white" placeholder="Ej. 6123-4567" style={{ background: '#0b0f19', border: '1px solid rgba(212,175,55,0.3)', padding: '1rem', borderRadius: '1rem' }} value={manualUser.specialPhone} onChange={e=>setManualUser({...manualUser, specialPhone:e.target.value})} />
                            </div>
                        </div>
                        <h4 style={{ fontWeight:800, marginBottom:'1rem', color: '#f8fafc' }}>Selecciona las Fichas ({manualUser.numberItems.reduce((a,c)=>a+c.quantity, 0)})</h4>
                        <div className="number-grid-fixed" style={{ maxHeight:'250px', overflowY:'auto', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'1.5rem', padding:'1rem', marginBottom:'2rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(60px, 1fr))', gap: '0.5rem', background: '#0b0f19' }}>
                            {selectedDrawView?.tickets?.map(t => {
                                const sel = manualUser.numberItems.find(x => x.number === t.number);
                                const dis = t.available_bills === 0 || t.status === 'sold';
                                const pad = (manualEntryModal.draw.end_range || 10).toString().length;
                                return (
                                    <div key={t.number} onClick={() => {
                                        if (dis) return;
                                        if (sel) {
                                            setManualUser({...manualUser, numberItems: manualUser.numberItems.filter(x => x.number !== t.number)});
                                        } else {
                                            setManualUser({...manualUser, numberItems: [...manualUser.numberItems, { number: t.number, quantity: 1 }]});
                                        }
                                    }} className={`number-item small ${dis ? 'disabled' : ''} ${sel ? 'selected' : ''}`} style={{
                                        width:'60px', height:'60px', borderRadius:'1rem', cursor: dis?'not-allowed':'pointer', display:'flex', alignItems:'center', justifyContent:'center',
                                        background: sel ? 'linear-gradient(135deg, #d4af37, #b8860b)' : dis ? 'rgba(255,255,255,0.02)' : 'rgba(212,175,55,0.05)',
                                        border: sel ? 'none' : dis ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(212,175,55,0.2)',
                                        color: sel ? '#0b0f19' : dis ? '#64748b' : '#d4af37',
                                        boxShadow: sel ? '0 0 15px rgba(212,175,55,0.4)' : 'none'
                                    }}>
                                        <span style={{ fontSize:'1.2rem', fontWeight:1000 }}>{t.number.toString().padStart(pad, '0')}</span>
                                    </div>
                                );
                            })}
                        </div>
                        <button type="submit" className="btn hover-scale w-full" style={{ background:'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', borderRadius:'1.5rem', fontSize:'1.2rem', border:'none', padding: '1.2rem', fontWeight: 1000 }}>Confirmar Reserva VIP</button>
                    </form>
                </div>
            </div>
        )}

        {assignItemsModal && (
            <div className="modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 10000, background:'rgba(0,0,0,0.8)', backdropFilter:'blur(5px)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <div className="card shadow-2xl fade-in" style={{ width:'600px', padding:'3.5rem', borderRadius:'3rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'2rem' }}>
                        <h3 style={{ fontSize:'2rem', fontWeight:1000, color:'#d4af37' }}>
                            {assignItemsModal.items?.length > 0 ? "Modificar Fichas" : "Asignar Fichas"}
                        </h3>
                        <button type="button" onClick={() => setAssignItemsModal(null)} className="circular-btn" style={{ background:'rgba(255,255,255,0.05)', color:'white', border:'none' }}><X size={24}/></button>
                    </div>
                    <p style={{ color:'#94a3b8', marginBottom:'2rem' }}>Fichas de <strong style={{ color:'#f8fafc' }}>{assignItemsModal.user_name}</strong> - Requiere <strong style={{ color:'#d4af37' }}>{assignItemsModal.requestedQuantity}</strong> fichas.</p>
                    
                    <div className="number-grid-fixed" style={{ maxHeight:'350px', overflowY:'auto', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'1.5rem', padding:'1rem', marginBottom:'2rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(60px, 1fr))', gap: '0.5rem', background: '#0b0f19' }}>
                        {selectedDrawView?.tickets?.map(t => {
                            const sel = manualUser.numberItems.find(x => x.number === t.number);
                            const isCurrentlyOwnedByMe = assignItemsModal.items?.find(x => x.number === t.number);
                            const effectivelySold = (t.available_bills === 0 || t.status === 'sold') && !isCurrentlyOwnedByMe;
                            const pad = (selectedDrawView.draw.end_range || 10).toString().length;
                            return (
                                <div key={t.number} onClick={() => {
                                    if (effectivelySold) return;
                                    if (sel) {
                                        setManualUser({...manualUser, numberItems: manualUser.numberItems.filter(x => x.number !== t.number)});
                                    } else {
                                        setManualUser({...manualUser, numberItems: [...manualUser.numberItems, { number: t.number, quantity: 1 }]});
                                    }
                                }} className={`number-item small ${effectivelySold ? 'disabled' : ''} ${sel ? 'selected' : ''}`} style={{
                                    width:'60px', height:'60px', borderRadius:'1rem', cursor: effectivelySold?'not-allowed':'pointer', display:'flex', alignItems:'center', justifyContent:'center',
                                    background: sel ? 'linear-gradient(135deg, #d4af37, #b8860b)' : effectivelySold ? 'rgba(255,255,255,0.02)' : 'rgba(212,175,55,0.05)',
                                    border: sel ? 'none' : effectivelySold ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(212,175,55,0.2)',
                                    color: sel ? '#0b0f19' : effectivelySold ? '#64748b' : '#d4af37',
                                    boxShadow: sel ? '0 0 15px rgba(212,175,55,0.4)' : 'none'
                                }}>
                                    <span style={{ fontSize:'1.2rem', fontWeight:1000 }}>{t.number.toString().padStart(pad, '0')}</span>
                                </div>
                            );
                        })}
                    </div>
                    <button onClick={() => {
                        axios.put(`${API_URL}/admin/transactions/${assignItemsModal._id}/items`, { newItems: manualUser.numberItems }, { headers: { Authorization: `Bearer ${auth.token}` }})
                        .then(() => { notify("Fichas updated"); setAssignItemsModal(null); load(); if(selectedDrawView) openInspector(selectedDrawView.draw, 'sales'); })
                        .catch(err => notify(err.response?.data?.error || "Error", "error"));
                    }} className="btn hover-scale w-full" style={{ background:'linear-gradient(135deg, #d4af37, #b8860b)', color: '#0b0f19', borderRadius:'1.5rem', fontSize:'1.2rem', border:'none', padding: '1.2rem', fontWeight: 1000 }}>
                        Guardar Cambios ({manualUser.numberItems.reduce((a,c)=>a+c.quantity, 0)})
                    </button>
                </div>
            </div>
        )}

        {viewReceiptUrl && (
            <div className="modal-overlay" style={{ background:'rgba(0,0,0,0.85)', backdropFilter:'blur(5px)', position: 'fixed', inset: 0, zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }} onClick={() => setViewReceiptUrl(null)}>
                <div style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%', display: 'flex', flexDirection: 'column', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => setViewReceiptUrl(null)} style={{ position: 'absolute', top: '-40px', right: '0', background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Cerrar">
                        <X size={20}/>
                    </button>
                    <img src={viewReceiptUrl} alt="Comprobante de Pago" style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain', borderRadius: '1rem', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }} />
                </div>
            </div>
        )}
        </>
    );
};
/* --- Sorteo Animado Portal --- */
function SorteoPortal() {
    const { auth } = useAuth();
    const { notify } = useNotify();
    const navigate = useNavigate();
    
    // redirect if not organizer or superadmin
    useEffect(() => {
        if (!auth || (auth.user.role !== 'admin' && auth.user.role !== 'superadmin')) navigate('/');
    }, [auth, navigate]);

    // State
    const [dataSource, setDataSource] = useState('api'); // 'excel' or 'api'
    const [adminDraws, setAdminDraws] = useState([]);
    const [adminTrans, setAdminTrans] = useState([]);
    const [selectedDrawId, setSelectedDrawId] = useState('');
    
    const [rawFile, setRawFile] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [entriesPool, setEntriesPool] = useState([]);
    
    // Config
    const [winnersCount, setWinnersCount] = useState(1);
    const [allowRepeats, setAllowRepeats] = useState(false);
    
    // Draw state
    const [winners, setWinners] = useState([]);
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentSlotText, setCurrentSlotText] = useState('?');
    const [currentSlotNumber, setCurrentSlotNumber] = useState('000');
    
    useEffect(() => {
        if (auth && (auth.user.role === 'admin' || auth.user.role === 'superadmin')) {
            const h = { Authorization: `Bearer ${auth.token}` };
            axios.get(`${API_URL}/admin/draws`, { headers: h }).then(r => Array.isArray(r.data) && setAdminDraws(r.data)).catch(console.error);
            axios.get(`${API_URL}/admin/transactions`, { headers: h }).then(r => Array.isArray(r.data) && setAdminTrans(r.data)).catch(console.error);
        }
    }, [auth]);

    const handleSelectApiDraw = (drawId) => {
        setSelectedDrawId(drawId);
        if (!drawId) {
            setParticipants([]);
            setEntriesPool([]);
            setWinners([]);
            return;
        }

        const filteredTrans = adminTrans.filter(t => t.draw_id === drawId && t.status === 'confirmed');
        const parsedParticipantsMap = new Map();
        let pool = [];

        filteredTrans.forEach(t => {
            const key = `${t.user_name}-${t.user_phone}`;
            let part = parsedParticipantsMap.get(key);
            if (!part) {
                part = { name: t.user_name, id: '', phone: t.user_phone, numbers: [] };
                parsedParticipantsMap.set(key, part);
            }
            if (Array.isArray(t.items)) {
                t.items.forEach(item => {
                    for (let i = 0; i < (item.quantity || 1); i++) {
                        const numStr = String(item.number);
                        part.numbers.push(numStr);
                        pool.push({ name: part.name, id: part.id, phone: part.phone, number: numStr, participantRef: part });
                    }
                });
            }
        });

        const parsedParticipants = Array.from(parsedParticipantsMap.values());
        setParticipants(parsedParticipants);
        setEntriesPool(pool);
        setWinners([]);
        notify(`Cargado: ${parsedParticipants.length} participantes, ${pool.length} entradas validadas.`);
    };
    

    const parseExcel = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setRawFile(file);
        
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws);
                
                // Expected columns: "Nombre del comprador", "Cédula", "Teléfono", "Lista de números comprados"
                const parsedParticipants = [];
                let pool = [];
                
                data.forEach(row => {
                    const name = row['Nombre del comprador'] || row['Nombre'] || 'Anónimo';
                    const id = row['Cédula'] || row['Documento'] || '';
                    const phone = row['Teléfono'] || row['Celular'] || '';
                    const rawNumbers = row['Lista de números comprados'] || row['Números'] || '';
                    
                    // Split by comma, hyphens, or spaces
                    const numbersArr = String(rawNumbers).split(/[\s,-]+/).map(x => x.trim()).filter(x => x);
                    
                    if (numbersArr.length > 0) {
                        const participant = { name, id, phone, numbers: numbersArr };
                        parsedParticipants.push(participant);
                        
                        numbersArr.forEach(num => {
                            pool.push({ name, id, phone, number: num, participantRef: participant });
                        });
                    }
                });
                
                setParticipants(parsedParticipants);
                setEntriesPool(pool);
                setWinners([]);
                notify(`Importado: ${parsedParticipants.length} participantes, ${pool.length} entradas en total.`);
            } catch (err) {
                notify("Error al procesar el Excel. Verifica las columnas.", "error");
                console.error(err);
            }
        };
        reader.readAsBinaryString(file);
    };

    const runDraw = () => {
        if (entriesPool.length === 0) {
            notify("No hay entradas en el pool de sorteo.", "error");
            return;
        }
        if (winners.length >= winnersCount) {
            notify("Ya se han seleccionado todos los ganadores programados.", "error");
            return;
        }

        setIsDrawing(true);
        let ticks = 0;
        const totalTicks = 30; // 3 seconds at ~100ms
        
        const interval = setInterval(() => {
            const randomEntry = entriesPool[Math.floor(Math.random() * entriesPool.length)];
            setCurrentSlotText(randomEntry.name);
            setCurrentSlotNumber(randomEntry.number);
            ticks++;
            
            if (ticks >= totalTicks) {
                clearInterval(interval);
                
                // Final pick
                const finalIndex = Math.floor(Math.random() * entriesPool.length);
                const winnerEntry = entriesPool[finalIndex];
                
                setCurrentSlotText(winnerEntry.name);
                setCurrentSlotNumber(winnerEntry.number);
                
                setWinners(prev => [...prev, winnerEntry]);
                
                // Visual celebration
                confetti({
                    particleCount: 150,
                    spread: 80,
                    origin: { y: 0.6 },
                    colors: ['#d4af37', '#f3e8ff', '#a855f7', '#fbbf24']
                });
                
                notify(`¡${winnerEntry.name} ha ganado!`);
                
                // Remove from pool based on rules
                if (!allowRepeats) {
                    // Remove ALL entries from this person (using their ID or Phone as unique identifier, or Object Ref)
                    // If no id or phone are provided, use exact name match.
                    setEntriesPool(prev => prev.filter(e => {
                        const matchId = winnerEntry.id && e.id === winnerEntry.id;
                        const matchPhone = winnerEntry.phone && e.phone === winnerEntry.phone;
                        const matchName = e.name === winnerEntry.name;
                        return !(matchId || matchPhone || matchName);
                    }));
                } else {
                    // Just remove the winning exact entry to not draw it again
                    setEntriesPool(prev => prev.filter((e, idx) => idx !== finalIndex));
                }
                
                setTimeout(() => setIsDrawing(false), 1000);
            }
        }, 100);
    };

    const exportWinners = () => {
        if (winners.length === 0) return;
        const ws = XLSX.utils.json_to_sheet(winners.map((w, i) => ({
            'Puesto': i + 1,
            'Nombre': w.name,
            'Cédula': w.id,
            'Teléfono': w.phone,
            'Número Ganador': w.number
        })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Ganadores");
        XLSX.writeFile(wb, "Ganadores_Sorteo.xlsx");
    };

    if (!auth || (auth.user.role !== 'admin' && auth.user.role !== 'superadmin')) return null;

    return (
        <main className="container" style={{ padding: '4rem 1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem' }}>
                <h1 style={{ fontWeight:1000, fontSize:'3.2rem', color:'#f8fafc' }}>
                    <Crown size={40} color="#d4af37" style={{ verticalAlign:'text-top', marginRight:'1rem' }}/>
                    Tómbola VIP <span style={{ color:'#d4af37' }}>Animada</span>
                </h1>
            </div>

            <div className="admin-grid" style={{ gap:'3rem', gridTemplateColumns:'1fr 340px' }}>
                {/* Main Action Area */}
                <div style={{ display:'flex', flexDirection:'column', gap:'3rem' }}>
                    
                    {/* Step 1: Data Import */}
                    <div className="card shadow-md" style={{ borderRadius:'2rem', padding:'3rem', background:'#131a26', border:'1px solid rgba(212,175,55,0.2)' }}>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'2rem' }}>
                            <h3 className="section-title" style={{ margin:0, display:'flex', alignItems:'center', gap:'0.8rem', color: '#f8fafc' }}><Upload color="#d4af37"/> 1. Cargar Participantes VIP</h3>
                            <div className="tabs-mini" style={{ margin:0, background:'#0b0f19', padding:'0.3rem', borderRadius:'1rem', display:'flex', gap:'0.2rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <button onClick={() => {setDataSource('api'); setSelectedDrawId(''); setParticipants([]); setEntriesPool([]); setWinners([]);}} className={`btn sm-btn`} style={{ borderRadius:'0.8rem', border:'none', background: dataSource==='api'?'#d4af37':'transparent', color: dataSource==='api'?'#0b0f19':'#94a3b8', fontWeight: dataSource==='api'?1000:800 }}>Sorteo VIP Activo</button>
                                <button onClick={() => {setDataSource('excel'); setRawFile(null); setParticipants([]); setEntriesPool([]); setWinners([]);}} className={`btn sm-btn`} style={{ borderRadius:'0.8rem', border:'none', background: dataSource==='excel'?'#d4af37':'transparent', color: dataSource==='excel'?'#0b0f19':'#94a3b8', fontWeight: dataSource==='excel'?1000:800 }}>Desde Excel</button>
                            </div>
                        </div>
                        
                        {dataSource === 'api' ? (
                            <div>
                                <label className="input-label" style={{ fontWeight:800, marginBottom:'0.5rem', display:'block', color:'#94a3b8' }}>Selecciona un Sorteo VIP para cargar los participantes con fichas verificadas:</label>
                                <select className="btn w-full text-left text-white" style={{ fontSize:'1.1rem', padding:'1rem', background:'#0b0f19', borderColor:'rgba(212,175,55,0.3)', borderRadius: '1rem' }} value={selectedDrawId} onChange={e => handleSelectApiDraw(e.target.value)}>
                                    <option value="" style={{ background:'#131a26', color:'#94a3b8' }}>-- Elige un Sorteo VIP --</option>
                                    {adminDraws.map(d => <option key={d._id} value={d._id} style={{ background:'#131a26', color:'#f8fafc' }}>{d.title} ({d.type === 'raffle'?'Tómbola VIP':'Jugada VIP'})</option>)}
                                </select>
                                
                                {selectedDrawId && participants.length === 0 && (
                                    <div style={{ padding:'2rem', textAlign:'center', color:'#64748b', background:'#0b0f19', borderRadius:'1rem', marginTop:'1.5rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                                        No hay fichas validadas para este Sorteo VIP.
                                    </div>
                                )}
                            </div>
                        ) : (
                            !rawFile ? (
                                <div style={{ border:'3px dashed rgba(212,175,55,0.3)', borderRadius:'1.5rem', padding:'4rem 2rem', textAlign:'center', background:'#0b0f19', position:'relative', transition:'all 0.3s', cursor:'pointer' }}>
                                    <input type="file" accept=".xlsx, .xls, .csv" onChange={parseExcel} style={{ opacity:0, position:'absolute', top:0, left:0, width:'100%', height:'100%', cursor:'pointer' }} />
                                    <Upload size={48} color="#d4af37" style={{ margin:'0 auto 1.5rem' }}/>
                                    <h4 style={{ fontSize:'1.4rem', color:'#94a3b8' }}>Arrastra o selecciona un archivo Excel (.xlsx / .csv)</h4>
                                    <p style={{ color:'#64748b', marginTop:'0.5rem' }}>Columnas esperadas: Nombre del comprador, Cédula, Teléfono, Lista de números comprados</p>
                                </div>
                            ) : (
                                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', background:'#0b0f19', padding:'1rem 1.5rem', borderRadius:'1rem', marginBottom:'1.5rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                                    <div style={{ fontWeight:800, color:'#f8fafc' }}><FileText size={20} style={{ verticalAlign:'middle', marginRight:'0.5rem', color:'#d4af37' }}/> {rawFile.name}</div>
                                    <button className="btn sm-btn hover-scale" style={{ background:'rgba(255,255,255,0.05)', color: '#f8fafc', border:'1px solid rgba(255,255,255,0.1)', padding:'0.5rem 1rem', borderRadius:'0.8rem' }} onClick={() => { setRawFile(null); setParticipants([]); setEntriesPool([]); setWinners([]); }}>Cambiar Archivo</button>
                                </div>
                            )
                        )}
                        
                        {participants.length > 0 && (

                                <div style={{ maxHeight:'300px', overflowY:'auto', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'1rem', marginTop: '1.5rem' }}>
                                    <table className="data-table" style={{ margin:0, background: '#0b0f19' }}>
                                        <thead style={{ position:'sticky', top:0, zIndex:10, background: '#131a26' }}>
                                            <tr><th style={{ color: '#d4af37' }}>Miembro VIP</th><th style={{ color: '#d4af37' }}>Cédula</th><th style={{ color: '#d4af37' }}>Contacto VIP</th><th style={{ color: '#d4af37' }}>Fichas de Sorteo</th></tr>
                                        </thead>
                                        <tbody>
                                            {participants.slice(0,50).map((p, i) => (
                                                <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                    <td style={{ fontWeight:800, color: '#f8fafc' }}>{p.name}</td>
                                                    <td style={{ color: '#94a3b8' }}>{p.id}</td>
                                                    <td><a href={formatWaLink(p.phone)} target="_blank" rel="noreferrer" style={{ color:'#c084fc', textDecoration:'underline', fontWeight: 800 }}>{p.phone}</a></td>
                                                    <td style={{ color:'#d4af37', fontWeight:800 }}>{p.numbers.join(', ')} <small style={{ opacity:0.5, color: '#64748b' }}>({p.numbers.length})</small></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    {participants.length > 50 && <div style={{ padding:'1rem', textAlign:'center', background:'#131a26', color:'#64748b', fontWeight:800 }}>... y {participants.length - 50} más</div>}
                                </div>
                        )}
                    </div>

                    {/* Step 3: The Draw Machine */}
                    <div className="card shadow-2xl glass" style={{ borderRadius:'2.5rem', padding:'4rem', border:'1px solid rgba(212,175,55,0.3)', background: 'linear-gradient(135deg, #131a26, #0b0f19)', textAlign:'center', position:'relative', overflow:'hidden' }}>
                        <h3 style={{ fontSize:'2rem', fontWeight:1000, marginBottom:'2rem', color:'#d4af37' }}>El Bombo de la Fortuna VIP</h3>
                        
                        <div className="slot-box" style={{ marginBottom:'3rem', background: '#0b0f19', border: '1px solid rgba(212,175,55,0.2)', padding: '2rem', borderRadius: '2rem', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8)' }}>
                            <div className={`slot-text ${isDrawing ? 'spinning' : ''} ${(winners.length > 0 && !isDrawing) ? 'winner' : ''}`} style={{ fontSize: '2rem', fontWeight: 1000, color: '#f8fafc', textShadow: '0 0 10px rgba(212,175,55,0.5)' }}>
                                {isDrawing ? `${currentSlotText} - ¡Ficha Nº ${currentSlotNumber}!` : 
                                 (winners.length > 0 ? `¡${winners[winners.length-1].name} gana con la ficha ${winners[winners.length-1].number}!` : '¿Quién será el miembro VIP afortunado?')}
                            </div>
                        </div>

                        <button 
                            className="btn hover-scale" 
                            disabled={isDrawing || entriesPool.length === 0 || winners.length >= winnersCount}
                            onClick={runDraw}
                            style={{ 
                                background: (isDrawing || entriesPool.length===0 || winners.length>=winnersCount) ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, #d4af37, #b8860b)',
                                color: (isDrawing || entriesPool.length===0 || winners.length>=winnersCount) ? '#64748b' : '#0b0f19',
                                padding:'1.5rem 4rem', fontSize:'1.6rem', borderRadius:'2rem', boxShadow: (isDrawing || entriesPool.length===0 || winners.length>=winnersCount) ? 'none' : '0 10px 25px rgba(212, 175, 55, 0.2)',
                                border: 'none', fontWeight: 1000, cursor: (isDrawing || entriesPool.length===0 || winners.length>=winnersCount) ? 'not-allowed' : 'pointer'
                            }}>
                            <Play fill={(isDrawing || entriesPool.length===0 || winners.length>=winnersCount) ? '#64748b' : '#0b0f19'} style={{ verticalAlign: 'middle', marginRight: '0.5rem' }}/> {isDrawing ? 'Girando Bombo...' : (winners.length >= winnersCount ? 'Sorteo VIP Finalizado' : '¡Girar Tómbola VIP!')}
                        </button>
                    </div>

                </div>

                {/* Sidebar: Config & Winners */}
                <div style={{ display:'flex', flexDirection:'column', gap:'2rem' }}>
                    <div className="card shadow-md" style={{ background:'#131a26', border:'1px solid rgba(212,175,55,0.2)', padding:'2rem', borderRadius:'2rem' }}>
                        <h3 className="section-title" style={{ fontSize:'1.2rem', display:'flex', alignItems:'center', gap:'0.6rem', color: '#f8fafc' }}><Settings size={20} color="#d4af37"/> Configuración</h3>
                        
                        <div style={{ marginBottom:'1.5rem' }}>
                            <label className="input-label" style={{ fontWeight:800, color: '#94a3b8', marginBottom: '0.5rem', display: 'block' }}>¿Cuántos ganadores?</label>
                            <input type="number" min="1" className="btn w-full text-left text-white" style={{ background: '#0b0f19', border: '1px solid rgba(212,175,55,0.3)', padding: '0.8rem 1rem', borderRadius: '1rem' }} value={winnersCount} onChange={e => setWinnersCount(parseInt(e.target.value)||1)} disabled={winners.length > 0} />
                        </div>
                        
                        <div style={{ display:'flex', alignItems:'center', gap:'1rem', padding:'1rem', background:'#0b0f19', borderRadius:'1rem', cursor: winners.length>0 ? 'not-allowed' : 'pointer', border: '1px solid rgba(255,255,255,0.05)' }}
                             onClick={() => winners.length===0 && setAllowRepeats(!allowRepeats)}>
                            <div style={{ width:'40px', height:'24px', background: allowRepeats ? '#d4af37' : 'rgba(255,255,255,0.1)', borderRadius:'12px', position:'relative', transition:'all 0.3s' }}>
                                <div style={{ width:'18px', height:'18px', background: allowRepeats ? '#0b0f19' : 'white', borderRadius:'50%', position:'absolute', top:'3px', left: allowRepeats ? '19px' : '3px', transition:'all 0.3s' }}/>
                            </div>
                            <div style={{ flex:1 }}>
                                <div style={{ fontWeight:800, fontSize:'0.9rem', color: '#f8fafc' }}>Permitir repetir ganador</div>
                                <div style={{ fontSize:'0.75rem', color:'#64748b', lineHeight:1.2 }}>Si está inactivo, cuando alguien gane, se eliminan todas sus demás entradas.</div>
                            </div>
                        </div>

                        <hr style={{ margin:'2rem 0', borderColor:'rgba(255,255,255,0.05)' }}/>

                        <div>
                            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'0.8rem', fontSize:'1.1rem' }}>
                                <span style={{ color:'#94a3b8' }}>Miembros VIP</span>
                                <strong style={{ color:'#f8fafc' }}>{participants.length}</strong>
                            </div>
                            <div style={{ display:'flex', justifyContent:'space-between', fontSize:'1.1rem' }}>
                                <span style={{ color:'#94a3b8' }}>Fichas de Sorteo</span>
                                <strong style={{ color:'#d4af37' }}>{entriesPool.length}</strong>
                            </div>
                        </div>
                    </div>

                    {winners.length > 0 && (
                        <div className="card shadow-lg" style={{ background:'linear-gradient(180deg, #131a26 0%, #0b0f19 100%)', border: '1px solid rgba(212,175,55,0.3)', padding:'2rem', borderRadius:'2rem', color:'white' }}>
                            <h3 style={{ fontSize:'1.5rem', fontWeight:1000, color:'#f8fafc', marginBottom:'1.5rem', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                                <span><Crown size={24} color="#d4af37" style={{ verticalAlign:'middle', marginRight:'0.5rem' }}/> Ganadores VIP</span>
                                <span style={{ background:'#d4af37', color: '#0b0f19', padding:'0.2rem 0.8rem', borderRadius:'1rem', fontSize:'0.9rem', fontWeight: 1000 }}>{winners.length}/{winnersCount}</span>
                            </h3>
                            
                            <div style={{ display:'flex', flexDirection:'column', gap:'1rem', maxHeight:'300px', overflowY:'auto', paddingRight:'0.5rem' }}>
                                {winners.map((w, index) => (
                                    <div key={index} className="winner-card fade-in" style={{ padding:'1rem', borderRadius:'1rem', background:'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.2)', color:'#f8fafc', position:'relative', overflow:'hidden' }}>
                                        <div style={{ position:'absolute', top:'-10px', right:'-10px', fontSize:'4rem', opacity:0.05, fontWeight:1000, color: '#d4af37' }}>{index+1}</div>
                                        <div style={{ fontSize:'0.8rem', fontWeight:900, color:'#d4af37', marginBottom:'0.2rem' }}>GANADOR VIP #{index+1}</div>
                                        <div style={{ fontSize:'1.1rem', fontWeight:1000, lineHeight:1.2 }}>{w.name}</div>
                                        <div style={{ fontSize:'1.3rem', fontWeight:1000, color:'#c084fc', marginTop:'0.5rem' }}>Ficha Nº {w.number}</div>
                                    </div>
                                ))}
                            </div>

                            <button onClick={exportWinners} className="btn hover-scale w-full" style={{ marginTop:'2rem', background:'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)', color:'#c084fc', padding:'1rem', borderRadius: '1.2rem', fontWeight: 1000, cursor:'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                <Download size={20}/> Exportar Ganadores
                            </button>
                        </div>
                    )}
                </div>

            </div>
        </main>
    );
};

export default function App() {
  return (
    <ErrorBoundary>
        <AuthProvider>
            <NotificationProvider>
                <Router>
                    <Navbar />
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/draw/:id" element={<DrawDetail />} />
                        <Route path="/portal" element={<UserPortal />} />
                        <Route path="/admin" element={<AdminPortal />} />
                        <Route path="/sorteo" element={<SorteoPortal />} />
                    </Routes>
                </Router>
            </NotificationProvider>
        </AuthProvider>
    </ErrorBoundary>
  );
}
