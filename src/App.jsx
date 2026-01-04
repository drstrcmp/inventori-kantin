import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Package, History, Settings, LogOut, 
  TrendingDown, TrendingUp, FileText, Lock, User, 
  Menu, X, Plus, Minus, Printer, FileSpreadsheet, KeyRound, ShieldCheck,
  AlertTriangle, Send, CheckCircle, Calendar, Clock, Users, Loader, Box
} from 'lucide-react';

// --- KONFIGURASI SPREADSHEET ---
const GOOGLE_SHEET_URL = "https://docs.google.com/spreadsheets/d/1eo04ArvvI2qjoRMtH0TRyAPFbvymO4BjtRqcl5aA7fo/edit?usp=sharing"; 

// --- KONFIGURASI TELEGRAM ---
const TELEGRAM_CONFIG = {
  BOT_TOKEN: "8541870058:AAEWGHdnc6_qzzFHRd5iJM_NK4ZNcKn1M_4", 
  CHAT_ID: "5044777214"      
};

const BATAS_MINIMUM = 50; 
const JAM_LAPORAN_OTOMATIS = "17:00"; 

// --- KOMPONEN KECIL ---
const Card = ({ title, value, subtext, icon: Icon, color }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-start justify-between hover:shadow-md transition-shadow">
    <div>
      <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
      <h3 className="text-3xl font-bold text-slate-800">{value}</h3>
      <p className={`text-xs mt-2 font-medium ${color}`}>{subtext}</p>
    </div>
    <div className={`p-3 rounded-lg ${color.replace('text-', 'bg-').replace('600', '100').replace('500', '50')}`}>
      <Icon className={`w-6 h-6 ${color}`} />
    </div>
  </div>
);

// --- APLIKASI UTAMA ---
export default function App() {
  const [session, setSession] = useState({ user: null, dept: null, role: 'guest' }); 
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const [showLowStockAlert, setShowLowStockAlert] = useState(false);
  const [notifStatus, setNotifStatus] = useState('idle'); 
  
  // State Data User dari Spreadsheet
  const [dbUsers, setDbUsers] = useState([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);

  const [inventory, setInventory] = useState(() => {
    const saved = localStorage.getItem('pro_inventory');
    return saved ? JSON.parse(saved) : { current: 150, threshold: BATAS_MINIMUM, max: 500 };
  });

  const [logs, setLogs] = useState(() => {
    const saved = localStorage.getItem('pro_logs');
    return saved ? JSON.parse(saved) : [];
  });

  const [selectedUserId, setSelectedUserId] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [transaction, setTransaction] = useState({ amount: 1, note: '' });

  // --- FETCH DATA USER (DENGAN PASSWORD DARI KOLOM KE-5) ---
  useEffect(() => {
    const fetchUsers = async () => {
      let targetUrl = GOOGLE_SHEET_URL;
      if (targetUrl.includes('/edit')) {
        targetUrl = targetUrl.replace(/\/edit.*$/, '/export?format=csv');
      }

      try {
        const response = await fetch(targetUrl);
        const text = await response.text();

        if (text.trim().startsWith("<!DOCTYPE html") || text.includes("<html")) {
          console.error("Gagal membaca CSV. Sheet mungkin Private.");
          // Fallback dummy
          setDbUsers([
            { id: 'ADM', nama: 'Admin (Contoh)', dept: 'Gudang', role: 'admin', password: 'admin' }
          ]);
          setIsLoadingUsers(false);
          return;
        }
        
        const rows = text.split('\n').slice(1); 
        const parsedData = rows.map(row => {
          // Regex split koma aman
          const cols = row.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/); 
          if (cols.length < 4) return null; // Minimal 4 kolom (ID, Nama, Dept, Role)
          
          const clean = (str) => str ? str.replace(/^"|"$/g, '').trim() : '';
          return {
            id: clean(cols[0]),
            nama: clean(cols[1]),
            dept: clean(cols[2]),
            role: clean(cols[3]).toLowerCase(),
            // Ambil Password dari Kolom ke-5 (Index 4)
            // Jika kosong di excel, default jadi string kosong
            password: clean(cols[4] || '') 
          };
        }).filter(item => item !== null && item.id !== "");

        setDbUsers(parsedData);
      } catch (error) {
        console.error("Error Fetching:", error);
      } finally {
        setIsLoadingUsers(false);
      }
    };

    fetchUsers();
  }, []);

  useEffect(() => {
    localStorage.setItem('pro_inventory', JSON.stringify(inventory));
    localStorage.setItem('pro_logs', JSON.stringify(logs));
  }, [inventory, logs]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':'); 
      const todayDate = now.toDateString();
      const lastReportDate = localStorage.getItem('last_auto_report_date');

      if (currentTime === JAM_LAPORAN_OTOMATIS && lastReportDate !== todayDate) {
        sendDailyReport(true);
      }
    }, 60000); 
    return () => clearInterval(interval);
  }, [inventory, logs]);

  const handleLogin = (e) => {
    e.preventDefault();
    const user = dbUsers.find(u => u.id === selectedUserId);
    
    if (!user) { 
      alert("Silakan pilih nama Anda terlebih dahulu!"); 
      return; 
    }

    // CEK PASSWORD DARI SPREADSHEET
    if (user.role === 'admin') {
      // Ambil password dari data user, kalau di excel kosong, pakai default 'admin123'
      const correctPass = user.password || 'admin123';
      
      if (adminPass !== correctPass) {
        alert("Password Admin salah!");
        return;
      }
    }

    setSession({ user: user.nama, dept: user.dept, role: user.role });
  };

  const handleLogout = () => {
    setSession({ user: null, dept: null, role: 'guest' });
    setSelectedUserId(""); setAdminPass(""); setActiveMenu('dashboard');
  };

  const sendTelegramMessage = async (text) => {
    const url = `https://api.telegram.org/bot${TELEGRAM_CONFIG.BOT_TOKEN}/sendMessage`;
    try {
      await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: TELEGRAM_CONFIG.CHAT_ID, text: text, parse_mode: 'Markdown' })
      });
      return true;
    } catch (e) { console.error(e); return false; }
  };

  const updateStock = (type, qty, via = 'Manual') => {
    const qtyNum = parseInt(qty);
    if (qtyNum <= 0) return;
    if (type === 'OUT' && inventory.current < qtyNum) { alert("Stok kurang!"); return; }

    let newStock = type === 'OUT' ? inventory.current - qtyNum : inventory.current + qtyNum;
    setInventory(prev => ({ ...prev, current: newStock }));
    
    const newLog = {
      id: Date.now(), date: new Date().toISOString(),
      user: session.user, dept: session.dept,
      type: type, amount: qtyNum, balance: newStock,
      note: transaction.note || (type === 'IN' ? 'Restock Admin' : 'Pengambilan Barang')
    };
    setLogs(prev => [newLog, ...prev]);
    
    if (type === 'OUT') {
      setTransaction({ amount: 1, note: '' });
      if (newStock <= BATAS_MINIMUM) {
        setShowLowStockAlert(true); setNotifStatus('sending');
        const alertMsg = `🚨 *DARURAT: STOK KRITIS!* 🚨\n\n📦 Sisa Stok: *${newStock} Dus*\n⚠️ Batas Aman: ${BATAS_MINIMUM} Dus\n👤 User: ${newLog.user}\n\nMohon restock!`;
        sendTelegramMessage(alertMsg).then(s => setNotifStatus(s ? 'success' : 'error'));
      } else {
        alert("Berhasil mengambil barang!");
      }
    } else {
      setTransaction(prev => ({ ...prev, amount: 1, note: '' })); 
      alert("Stok berhasil ditambahkan!");
      if (newStock > BATAS_MINIMUM) { setShowLowStockAlert(false); setNotifStatus('idle'); }
    }
  };

  const sendDailyReport = async (isAuto = false) => {
    if (!isAuto && !confirm("Kirim laporan?")) return;
    const today = new Date().toDateString();
    const todayLogs = logs.filter(l => new Date(l.date).toDateString() === today);
    const totalOut = todayLogs.filter(l => l.type === 'OUT').reduce((a,b) => a + b.amount, 0);
    const totalIn = todayLogs.filter(l => l.type === 'IN').reduce((a,b) => a + b.amount, 0);
    const title = isAuto ? "🤖 *LAPORAN HARIAN OTOMATIS*" : "📊 *LAPORAN HARIAN MANUAL*";
    const reportMsg = `${title}\n📅 ${new Date().toLocaleDateString('id-ID')}\n\n🔻 Keluar: *${totalOut} Dus*\n🟢 Masuk: *${totalIn} Dus*\n📦 *Sisa Stok: ${inventory.current} Dus*`;
    const success = await sendTelegramMessage(reportMsg);
    if (success) { localStorage.setItem('last_auto_report_date', today); if(!isAuto) alert("Terkirim!"); }
  };

  const downloadExcel = () => {
    const tableContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head></head><body><table border="1"><thead><tr style="background-color:#f0f0f0;"><th>Waktu</th><th>Nama</th><th>Dept</th><th>Tipe</th><th>Jml</th><th>Sisa</th><th>Ket</th></tr></thead><tbody>${logs.map(l => `<tr><td>${new Date(l.date).toLocaleString('id-ID')}</td><td>${l.user}</td><td>${l.dept}</td><td>${l.type}</td><td>${l.amount}</td><td>${l.balance}</td><td>${l.note}</td></tr>`).join('')}</tbody></table></body></html>`;
    const blob = new Blob([tableContent], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `Laporan_${new Date().toISOString().slice(0,10)}.xls`; link.click();
  };

  const printPDF = () => window.print();
  const getStatusColor = () => {
    if (inventory.current === 0) return 'text-red-600 bg-red-50 border-red-200';
    if (inventory.current <= BATAS_MINIMUM) return 'text-orange-600 bg-orange-50 border-orange-200';
    return 'text-emerald-600 bg-emerald-50 border-emerald-200';
  };

  if (!session.user) {
    const currentUserDetail = dbUsers.find(u => u.id === selectedUserId);
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-100 p-4 font-sans">
        <div className="bg-white shadow-2xl rounded-2xl p-8 border border-slate-100 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
              <Package className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">Sistem Inventori</h1>
            <p className="text-slate-500 text-sm">
              {isLoadingUsers ? "Sedang menghubungkan ke Database..." : "Masuk menggunakan Data Karyawan"}
            </p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-2">Pilih Nama Karyawan</label>
              <div className="relative">
                <Users className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                <select required className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer disabled:bg-slate-100" value={selectedUserId} onChange={(e) => { setSelectedUserId(e.target.value); setAdminPass(""); }} disabled={isLoadingUsers}>
                  <option value="">{isLoadingUsers ? "Loading..." : "-- Cari Nama Anda --"}</option>
                  {dbUsers.map((u) => (<option key={u.id} value={u.id}>{u.nama}</option>))}
                </select>
                {isLoadingUsers && <div className="absolute right-3 top-3.5"><Loader className="w-5 h-5 text-blue-500 animate-spin"/></div>}
              </div>
            </div>
            {currentUserDetail && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 animate-fade-in">
                <div className="flex justify-between text-sm mb-1"><span className="text-slate-500">Departemen:</span><span className="font-bold text-slate-800">{currentUserDetail.dept}</span></div>
                <div className="flex justify-between text-sm"><span className="text-slate-500">Status:</span><span className={`font-bold uppercase text-xs px-2 py-0.5 rounded ${currentUserDetail.role==='admin'?'bg-emerald-100 text-emerald-700':'bg-blue-100 text-blue-700'}`}>{currentUserDetail.role}</span></div>
              </div>
            )}
            {currentUserDetail?.role === 'admin' && (
              <div className="animate-slide-down">
                <label className="block text-xs font-bold text-slate-600 uppercase mb-2">Password Admin</label>
                <div className="relative"><KeyRound className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" /><input type="password" className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="Masukkan Password..." value={adminPass} onChange={(e) => setAdminPass(e.target.value)} autoFocus /></div>
              </div>
            )}
            <button disabled={isLoadingUsers} className={`w-full font-bold py-3 rounded-xl transition shadow-lg mt-4 text-white disabled:opacity-50 disabled:cursor-not-allowed ${currentUserDetail?.role==='admin' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'}`}>{currentUserDetail?.role === 'admin' ? 'Verifikasi Admin' : 'Masuk Sistem'}</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex text-slate-800 relative">
      {showLowStockAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-bounce-short">
            <div className="flex justify-center mb-4"><div className={`p-4 rounded-full ${notifStatus==='success'?'bg-green-100':'bg-red-100'}`}>{notifStatus === 'success' ? <CheckCircle className="w-12 h-12 text-green-600"/> : <Send className="w-12 h-12 text-blue-600" />}</div></div>
            <h2 className="text-2xl font-bold text-center text-slate-800 mb-2">{notifStatus === 'sending' ? 'MENGHUBUNGI TELEGRAM...' : notifStatus === 'success' ? 'TERKIRIM KE ANDA!' : 'PERINGATAN STOK!'}</h2>
            <p className="text-center text-slate-600 mb-6">Sisa stok: <strong>{inventory.current} Dus</strong>.<br/>{notifStatus === 'success' ? "Pesan darurat sudah masuk ke Telegram Anda." : "Sistem sedang mencoba mengirim pesan..."}</p>
            <div className="space-y-3"><button onClick={() => setShowLowStockAlert(false)} className="w-full text-sm text-slate-400 py-2 hover:text-slate-600">Tutup</button></div>
          </div>
        </div>
      )}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200 flex-col fixed h-full z-10 print:hidden">
        <div className="p-6 border-b flex items-center space-x-3"><div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-2 rounded-lg shadow-md"><Package className="w-6 h-6 text-white" /></div><span className="font-bold text-lg">InventoriApp</span></div>
        <nav className="flex-1 p-4 space-y-2">
          <button onClick={() => setActiveMenu('dashboard')} className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium ${activeMenu==='dashboard'?'bg-blue-50 text-blue-700':'text-slate-600'}`}><LayoutDashboard className="w-5 h-5"/><span>Dashboard</span></button>
          <button onClick={() => setActiveMenu('laporan')} className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium ${activeMenu==='laporan'?'bg-blue-50 text-blue-700':'text-slate-600'}`}><History className="w-5 h-5"/><span>Laporan</span></button>
          {session.role === 'admin' && <button onClick={() => setActiveMenu('restock')} className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium ${activeMenu==='restock'?'bg-blue-50 text-blue-700':'text-slate-600'}`}><Settings className="w-5 h-5"/><span>Admin</span></button>}
        </nav>
        <div className="p-4 border-t bg-slate-50 m-4 rounded-xl">
          <div className="flex items-center space-x-3 mb-3"><div className="bg-white border p-2 rounded-full"><User className="w-4 h-4 text-blue-600"/></div><div className="overflow-hidden"><p className="text-sm font-bold truncate text-slate-800">{session.user}</p><p className="text-xs text-slate-500 truncate">{session.dept}</p></div></div>
          <button onClick={handleLogout} className="w-full bg-white border hover:bg-red-50 hover:text-red-600 py-2 rounded-lg text-xs font-bold transition">Logout</button>
        </div>
      </aside>
      <main className="flex-1 md:ml-64 p-4 md:p-8 overflow-y-auto print:ml-0 print:p-0">
        <div className="md:hidden flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-slate-200 print:hidden"><div className="flex items-center space-x-2"><Package className="w-6 h-6 text-blue-600"/><span className="font-bold">Inventori</span></div><button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>{isMobileMenuOpen ? <X /> : <Menu />}</button></div>
        {isMobileMenuOpen && <div className="md:hidden bg-white rounded-xl shadow-lg border mb-6 p-2 space-y-1 print:hidden"><button onClick={()=>{setActiveMenu('dashboard');setIsMobileMenuOpen(false)}} className="w-full text-left px-4 py-3 rounded-lg text-sm font-medium">Dashboard</button><button onClick={()=>{setActiveMenu('laporan');setIsMobileMenuOpen(false)}} className="w-full text-left px-4 py-3 rounded-lg text-sm font-medium">Laporan</button>{session.role==='admin' && <button onClick={()=>{setActiveMenu('restock');setIsMobileMenuOpen(false)}} className="w-full text-left px-4 py-3 rounded-lg text-sm font-medium">Admin Restock</button>}</div>}
        {activeMenu === 'dashboard' && (
          <div className="space-y-6 max-w-5xl">
            <div className="flex justify-between items-end print:hidden"><div><h2 className="text-2xl font-bold text-slate-800">Dashboard Utama</h2><p className="text-slate-500">Ringkasan stok dan permintaan barang.</p></div><span className={`px-4 py-2 rounded-full text-sm font-bold border ${getStatusColor()}`}>{inventory.current <= BATAS_MINIMUM ? 'KRITIS' : 'AMAN'}</span></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:hidden"><Card title="Sisa Stok Fisik" value={`${inventory.current} Dus`} subtext={`Kapasitas Max: ${inventory.max}`} icon={Package} color="text-blue-600" /><Card title="Barang Keluar Hari Ini" value={logs.filter(l => l.type === 'OUT' && new Date(l.date).toDateString() === new Date().toDateString()).reduce((a,b)=>a+b.amount,0)} subtext="Total Permintaan" icon={TrendingDown} color="text-orange-600" /><Card title="Log Terakhir" value={logs.length > 0 ? new Date(logs[0].date).toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit'}) : '-'} subtext="Waktu Aktivitas" icon={History} color="text-slate-600" /></div>
            
            {/* AREA INPUT UTAMA (MENGGANTIKAN QR) */}
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden relative print:hidden">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 flex items-center justify-between text-white">
                <div className="flex items-center gap-3">
                  <div className="bg-white/20 p-2 rounded-lg"><Box className="w-6 h-6 text-white"/></div>
                  <div><h2 className="text-xl font-bold">Form Pengambilan Barang</h2><p className="text-blue-100 text-sm opacity-90">Silakan isi jumlah dus yang diambil</p></div>
                </div>
              </div>
              <div className="p-8">
                <div className="flex flex-col md:flex-row gap-8 items-start">
                  <div className="w-full md:w-1/2">
                    <label className="block text-sm font-bold text-slate-600 uppercase mb-3">Jumlah Dus</label>
                    <div className="flex items-center border-2 border-slate-200 rounded-2xl overflow-hidden bg-slate-50">
                      <button onClick={()=>setTransaction({...transaction,amount:Math.max(1,transaction.amount-1)})} className="px-6 py-4 bg-slate-100 hover:bg-slate-200 border-r border-slate-200 text-slate-600 transition"><Minus className="w-6 h-6"/></button>
                      <input type="number" className="w-full text-center font-bold text-3xl outline-none text-slate-800 bg-transparent" value={transaction.amount} onChange={e=>setTransaction({...transaction,amount:parseInt(e.target.value)||0})}/>
                      <button onClick={()=>setTransaction({...transaction,amount:transaction.amount+1})} className="px-6 py-4 bg-slate-100 hover:bg-slate-200 border-l border-slate-200 text-slate-600 transition"><Plus className="w-6 h-6"/></button>
                    </div>
                  </div>
                  <div className="w-full md:w-1/2">
                    <label className="block text-sm font-bold text-slate-600 uppercase mb-3">Catatan / Keperluan (Opsional)</label>
                    <textarea className="w-full px-4 py-3 border-2 border-slate-200 rounded-2xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50 transition h-[86px] resize-none" placeholder="Contoh: Untuk meeting tamu VIP..." value={transaction.note} onChange={e=>setTransaction({...transaction,note:e.target.value})}/>
                  </div>
                </div>
                <button onClick={()=>updateStock('OUT', transaction.amount)} className="w-full mt-8 bg-blue-600 hover:bg-blue-700 text-white text-lg font-bold py-4 rounded-xl shadow-lg shadow-blue-200 transition transform active:scale-[0.99] flex items-center justify-center gap-3">
                  <Box className="w-6 h-6"/> AMBIL BARANG SEKARANG
                </button>
              </div>
            </div>
          </div>
        )}
        {activeMenu === 'laporan' && (<div className="space-y-6"><div className="flex justify-between print:hidden"><h2 className="text-2xl font-bold">Laporan</h2><div className="flex gap-2"><button onClick={downloadExcel} className="bg-green-600 text-white px-4 py-2 rounded-lg">Excel</button><button onClick={printPDF} className="bg-slate-800 text-white px-4 py-2 rounded-lg">Print</button></div></div><div className="bg-white rounded-xl border overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-slate-50 border-b"><tr><th className="p-4">Waktu</th><th className="p-4">User</th><th className="p-4">Dept</th><th className="p-4">Tipe</th><th className="p-4">Jml</th><th className="p-4">Sisa</th><th className="p-4">Ket</th></tr></thead><tbody>{logs.map(l=>(<tr key={l.id} className="border-b"><td className="p-4">{new Date(l.date).toLocaleString('id-ID')}</td><td className="p-4 font-bold">{l.user}</td><td className="p-4">{l.dept}</td><td className="p-4">{l.type}</td><td className="p-4">{l.amount}</td><td className="p-4">{l.balance}</td><td className="p-4">{l.note}</td></tr>))}</tbody></table></div></div></div>)}
        {activeMenu === 'restock' && session.role === 'admin' && (
            <div className="max-w-3xl mx-auto space-y-6 print:hidden"><div className="bg-emerald-50 border border-emerald-200 p-6 rounded-xl flex items-center justify-between"><div className="flex items-center gap-4"><div className="bg-white p-3 rounded-full"><Lock className="text-emerald-600"/></div><div><h2 className="font-bold text-emerald-800">Admin Restock Area</h2><p className="text-xs text-emerald-600">Laporan Otomatis jam {JAM_LAPORAN_OTOMATIS}</p></div></div><button onClick={() => sendDailyReport(false)} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-bold shadow-sm transition"><Send className="w-4 h-4" /> Kirim Laporan Manual</button></div><div className="bg-white p-8 rounded-xl border shadow-sm"><div className="flex gap-4 mb-6"><input type="number" className="flex-1 text-3xl font-bold p-4 border rounded-xl" value={transaction.amount} onChange={e=>setTransaction({...transaction,amount:parseInt(e.target.value)||0})}/><button onClick={()=>updateStock('IN',transaction.amount)} className="bg-emerald-600 text-white font-bold px-8 rounded-xl">TAMBAH</button></div><div className="grid grid-cols-4 gap-3">{[10,25,50,100].map(n=><button key={n} onClick={()=>updateStock('IN',n)} className="py-2 border rounded-lg hover:bg-slate-50">+{n}</button>)}</div></div></div>
        )}
      </main>
    </div>
  );
}