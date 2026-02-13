import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  onSnapshot, 
  query, 
  deleteDoc
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  Users, 
  BarChart3, 
  PlusCircle, 
  Save, 
  Trash2, 
  UserPlus,
  RefreshCw,
  LayoutDashboard,
  Target,
  AlertCircle,
  Zap,
  Table
} from 'lucide-react';

// Firebase Configuration
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'district-fh-tracker';

const BRANCHES = ["Bambang 1", "Bambang 2", "Almaguer", "Aritao", "Dupax"];
const CATEGORIES = ["Youth", "YSA", "New Member"];
const COMMON_ACTIONS = [
  "Reserve Ordinance",
  "Upload Photo",
  "Add Memory",
  "Attach Source",
  "Standardize Place",
  "Correct Name",
  "Merge Duplicates"
];

export default function App() {
  const [activeTab, setActiveTab] = useState('entry');
  const [entries, setEntries] = useState([]);
  const [user, setUser] = useState(null);
  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    branch: 'Bambang 1',
    category: 'Youth',
    memberName: '',      
    memberStatus: 'Active',
    ancestorName: '',    
    additionalAction: '',
    assistingLeader: ''
  });

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth error:", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = collection(db, 'artifacts', appId, 'public', 'data', 'records');
    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        const sortedData = data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        setEntries(sortedData);
      },
      (error) => {
        console.error("Firestore error:", error);
        showNotification("Error connecting to cloud", "error");
      }
    );
    return () => unsubscribe();
  }, [user]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const showNotification = (message, type) => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;

    if (!formData.memberName || !formData.ancestorName) {
      showNotification("Please fill in Member Name and Name Brought", "error");
      return;
    }

    const normalizedNewName = formData.ancestorName.toLowerCase().trim();
    if (entries.some(entry => entry.ancestorName.toLowerCase().trim() === normalizedNewName)) {
      showNotification("${formData.ancestorName}" is already recorded!, "error");
      return;
    }

    try {
      const docId = Date.now().toString();
      const newEntry = { 
        timestamp: new Date().toLocaleString(), 
        ...formData,
        submittedBy: user.uid
      };
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'records', docId), newEntry);
      setFormData(prev => ({ ...prev, ancestorName: '', additionalAction: '' }));
      showNotification("Saved to Cloud!", "success");
    } catch (err) {
      showNotification("Cloud save failed", "error");
    }
  };

  const clearMember = () => {
    setFormData({ ...formData, memberName: '', ancestorName: '', additionalAction: '', assistingLeader: '' });
    showNotification("Form reset", "success");
  };

  const deleteEntry = async (id) => {
    if (!user) return;
    if (confirm('Permanently delete this cloud record?')) {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'records', id));
        showNotification("Record deleted", "success");
      } catch (err) {
        showNotification("Delete failed", "error");
      }
    }
  };

  const calculateStats = () => {
    const totalNamesBrought = entries.length;
    const getUniqueSubmitters = (data) => new Set(data.map(e => e.memberName?.toLowerCase().trim())).size;
    const districtSubmitters = getUniqueSubmitters(entries);

    const getCategorySubmitters = (data, cat) => {
      const filtered = data.filter(e => e.category === cat);
      return getUniqueSubmitters(filtered);
    };

    const districtCategoryStats = CATEGORIES.reduce((acc, cat) => {
      acc[cat] = getCategorySubmitters(entries, cat);
      return acc;
    }, {});

    const branchBreakdown = BRANCHES.map(b => {
      const branchEntries = entries.filter(e => e.branch === b);
      return {
        name: b,
        namesBrought: branchEntries.length,
        totalSubmitters: getUniqueSubmitters(branchEntries),
        youth: getCategorySubmitters(branchEntries, "Youth"),
        ysa: getCategorySubmitters(branchEntries, "YSA"),
        newMember: getCategorySubmitters(branchEntries, "New Member")
      };
    });

    return { totalNamesBrought, districtSubmitters, districtCategoryStats, branchBreakdown };
  };

  const stats = calculateStats();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-10">
        <RefreshCw className="w-12 h-12 text-emerald-400 animate-spin mb-4" />
        <h2 className="text-xl font-black uppercase tracking-widest">Connecting...</h2>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-32">
      <header className="bg-slate-900 text-white p-5 sticky top-0 z-40 border-b border-slate-700">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
            <h1 className="text-xl font-black uppercase tracking-tighter flex items-center gap-2">
              <LayoutDashboard className="w-6 h-6 text-emerald-400" /> District Tracker
            </h1>
          </div>
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden sm:block">
            {entries.length} Total District Records
          </div>
        </div>
      </header>

      {notification && (
        <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-2xl shadow-2xl text-white font-black flex items-center gap-3 transition-all animate-in fade-in zoom-in duration-300 ${notification.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'}`}>
          {notification.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <Save className="w-5 h-5" />}
          {notification.message}
        </div>
      )}

      <main className="max-w-6xl mx-auto p-4">
        {activeTab === 'entry' && (
          <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-500">
            <div className="bg-white rounded-[2rem] p-7 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Users className="w-4 h-4" /> 1. Submitter Info
                </h2>
                <button onClick={clearMember} className="text-xs font-black text-emerald-600 bg-emerald-50 px-3 py-2 rounded-full">
                  <RefreshCw className="w-3 h-3" /> New Person
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <select name="branch" value={formData.branch} onChange={handleInputChange} className="p-4 rounded-2xl bg-slate-100 font-black outline-none border-2 border-transparent focus:border-emerald-500 transition-all cursor-pointer">
                  {BRANCHES.map(b => <option key={b}>{b}</option>)}
                </select>
                <select name="category" value={formData.category} onChange={handleInputChange} className="p-4 rounded-2xl bg-slate-100 font-black outline-none border-2 border-transparent focus:border-emerald-500 transition-all cursor-pointer">
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <input type="text" name="memberName" value={formData.memberName} onChange={handleInputChange} placeholder="Name of Member" className="w-full p-4 rounded-2xl bg-slate-100 font-black mb-4 outline-none border-2 border-transparent focus:border-emerald-500" />
              <div className="flex gap-6">
                {['Active', 'Inactive'].map(s => (
                  <label key={s} className="flex items-center gap-3 cursor-pointer">
                    <input type="radio" name="memberStatus" value={s} checked={formData.memberStatus === s} onChange={handleInputChange} className="w-5 h-5 accent-emerald-600" />
                    <span className="font-black text-slate-600 uppercase text-xs">{s === 'Inactive' ? 'Less Active' : s}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-emerald-600 rounded-[2rem] p-8 text-white shadow-2xl space-y-5">
              <h2 className="text-[10px] font-black uppercase tracking-widest opacity-70 flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-300" /> 2. Unique Entry
              </h2>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-emerald-200 ml-1">Name Brought</label>
                <div className="relative">
                  <UserPlus className="absolute left-4 top-5 w-6 h-6 text-emerald-300" />
                  <input type="text" name="ancestorName" value={formData.ancestorName} onChange={handleInputChange} placeholder="Ancestor Name" className="w-full pl-12 p-5 rounded-2xl bg-emerald-700/50 border-2 border-emerald-400 text-white font-black text-xl placeholder:text-emerald-300 outline-none focus:border-white shadow-inner" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                   <label className="text-[10px] font-black uppercase text-emerald-200 ml-1">Additional Action</label>
                   <input type="text" name="additionalAction" value={formData.additionalAction} onChange={handleInputChange} placeholder="e.g. Added Photo" className="w-full p-4 rounded-xl bg-emerald-700/50 border border-emerald-400 text-white font-bold outline-none" list="actions-list" />
                   <datalist id="actions-list">{COMMON_ACTIONS.map(a => <option key={a} value={a} />)}</datalist>
                </div>
                <div className="space-y-1">
                   <label className="text-[10px] font-black uppercase text-emerald-200 ml-1">Assisted By</label>
                   <input type="text" name="assistingLeader" value={formData.assistingLeader} onChange={handleInputChange} placeholder="Leader Name" className="w-full p-4 rounded-xl bg-emerald-700/50 border border-emerald-400 text-white font-bold outline-none" />
                </div>
              </div>
              <button onClick={handleSubmit} className="w-full bg-white text-emerald-800 font-black py-5 rounded-2xl shadow-xl active:scale-95 transition-all text-lg uppercase tracking-widest mt-2 flex justify-center items-center gap-2 hover:bg-slate-100">
                <Save className="w-6 h-6" /> Save Record
              </button>
            </div>
          </div>
        )}

        {activeTab === 'analysis' && (
          <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden text-center">
               <div className="absolute top-0 right-0 p-8 opacity-5"><Target className="w-40 h-40" /></div>
               <p className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.3em] mb-4">District Summary</p>
               <div className="grid grid-cols-2 gap-8 relative z-10">
                  <div>
                    <h3 className="text-6xl font-black">{stats.totalNamesBrought}</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase mt-2 tracking-widest">Unique Names</p>
                  </div>
                  <div>
                    <h3 className="text-6xl font-black text-emerald-400">{stats.districtSubmitters}</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase mt-2 tracking-widest">Total Submitters</p>
                  </div>
               </div>
               <div className="grid grid-cols-3 gap-4 mt-8 pt-8 border-t border-slate-700 relative z-10">
                  <div className="text-center">
                    <p className="text-3xl font-black text-blue-400">{stats.districtCategoryStats.Youth}</p>
                    <p className="text-[9px] font-black uppercase text-slate-500">Youth</p>
                  </div>
                  <div className="text-center border-x border-slate-700 px-2">
                    <p className="text-3xl font-black text-purple-400">{stats.districtCategoryStats.YSA}</p>
                    <p className="text-[9px] font-black uppercase text-slate-500">YSA</p>
                  </div>
                  <div className="text-center">
                    <p className="text-3xl font-black text-orange-400">{stats.districtCategoryStats["New Member"]}</p>
                    <p className="text-[9px] font-black uppercase text-slate-500">New Member</p>
                  </div>
               </div>
            </div>

            <div className="space-y-4">
              {stats.branchBreakdown.map(b => (
                <div key={b.name} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h5 className="text-xl font-black text-slate-800 uppercase">{b.name}</h5>
                      <p className="text-[9px] font-bold text-emerald-600 uppercase">Participation Data</p>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-black text-slate-900">{b.namesBrought}</div>
                      <p className="text-[10px] font-black text-slate-400 uppercase">Names</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <div className="bg-slate-900 text-white p-3 rounded-2xl text-center"><p className="text-xl font-black leading-none">{b.totalSubmitters}</p><p className="text-[7px] font-black uppercase text-slate-400 mt-1">Total</p></div>
                    <div className="bg-blue-50 text-blue-700 p-3 rounded-2xl text-center border border-blue-100"><p className="text-xl font-black leading-none">{b.youth}</p><p className="text-[7px] font-black uppercase text-blue-400 mt-1">Youth</p></div>
                    <div className="bg-purple-50 text-purple-700 p-3 rounded-2xl text-center border border-purple-100"><p className="text-xl font-black leading-none">{b.ysa}</p><p className="text-[7px] font-black uppercase text-purple-400 mt-1">YSA</p></div>
                    <div className="bg-orange-50 text-orange-700 p-3 rounded-2xl text-center border border-orange-100"><p className="text-xl font-black leading-none">{b.newMember}</p><p className="text-[7px] font-black uppercase text-orange-400 mt-1">New Mem</p></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'records' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2 tracking-tight px-2">
              <Table className="w-7 h-7 text-indigo-600" /> Branch Records Log
            </h2>
            
            {BRANCHES.map(branchName => {
              const branchData = entries.filter(e => e.branch === branchName);
              if (branchData.length === 0) return null;

              return (
                <div key={branchName} className="space-y-3">
                  <div className="flex items-center gap-3 px-4">
                    <div className="h-px flex-1 bg-slate-200"></div>
                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-[0.2em]">{branchName}</h3>
                    <div className="h-px flex-1 bg-slate-200"></div>
                  </div>

                  <div className="bg-white rounded-[1.5rem] shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200">
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-slate-500">Date</th>
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-slate-500">Member</th>
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-slate-500">Cat.</th>
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-emerald-600">Name Brought</th>
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-slate-500">Action</th>
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-slate-500">Asst</th>
                            <th className="p-4 text-[9px] font-black uppercase tracking-widest text-slate-500 w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {branchData.map(e => (
                            <tr key={e.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-4 text-[10px] font-bold text-slate-400 whitespace-nowrap">{e.timestamp.split(',')[0]}</td>
                              <td className="p-4 text-xs font-black text-slate-800">{e.memberName}</td>
                              <td className="p-4">
                                <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase ${
                                  e.category === 'Youth' ? 'bg-blue-100 text-blue-700' : 
                                  e.category === 'YSA' ? 'bg-purple-100 text-purple-700' : 
                                  'bg-orange-100 text-orange-700'
                                }`}>{e.category}</span>
                              </td>
                              <td className="p-4 text-sm font-black text-indigo-700 whitespace-nowrap">{e.ancestorName}</td>
                              <td className="p-4 text-[10px] font-bold text-slate-600">{e.additionalAction || '-'}</td>
                              <td className="p-4 text-[10px] font-bold text-slate-600">{e.assistingLeader || '-'}</td>
                              <td className="p-4 text-right">
                                <button onClick={() => deleteEntry(e.id)} className="text-slate-200 hover:text-red-500 transition-colors p-1">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })}

            {entries.length === 0 && (
              <div className="bg-white rounded-[2rem] p-20 text-center border-2 border-dashed border-slate-200">
                <Table className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                <p className="font-black uppercase tracking-widest text-slate-300">No records found yet</p>
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-slate-900/90 backdrop-blur-xl rounded-[2.5rem] p-2.5 shadow-2xl z-50 border border-white/10">
        <div className="flex justify-around items-center">
          {[
            { id: 'entry', icon: PlusCircle, label: 'Add Data' },
            { id: 'analysis', icon: BarChart3, label: 'Analysis' },
            { id: 'records', icon: Table, label: 'Records' }
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex flex-col items-center py-2.5 px-6 rounded-3xl transition-all duration-300 ${activeTab === tab.id ? 'bg-emerald-600 text-white shadow-lg scale-105' : 'text-slate-500 hover:text-white'}`}>
              <tab.icon className="w-6 h-6" />
              <span className="text-[9px] mt-1 font-black uppercase tracking-tighter">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
