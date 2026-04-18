import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  KanbanSquare, 
  LogOut, 
  Plus, 
  Search, 
  Moon, 
  Sun, 
  Edit2, 
  Trash2, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Menu,
  Calendar,
  CheckSquare,
  ChevronRight,
  MoreVertical,
  Filter,
  Mail,
  Lock,
  Loader2
} from 'lucide-react';

// --- Firebase Setup ---
import { initializeApp } from "firebase/app";

// AUTH
import { 
  getAuth, 
  onAuthStateChanged, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup
} from "firebase/auth";

// FIRESTORE
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  updateDoc, 
  onSnapshot 
} from "firebase/firestore";

// --- Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyChjkj0pcXOTjf8vdajtZZiKX8XJlsBoRo",
  authDomain: "task-manager-cf37c.firebaseapp.com",
  projectId: "task-manager-cf37c",
  storageBucket: "task-manager-cf37c.appspot.com",
  messagingSenderId: "238096054847",
  appId: "1:238096054847:web:a81bf3135697b4368e568a"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Constants ---
const STATUSES = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed'
};

const STATUS_COLORS = {
  [STATUSES.TODO]: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  [STATUSES.IN_PROGRESS]: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  [STATUSES.COMPLETED]: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
};

// --- Main App Component ---
export default function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState('board');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  // --- Actions ---
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  // --- Auth & Data ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      if (!user) setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const tasksRef = collection(db, 'users', user.uid, 'tasks');
    const unsubscribe = onSnapshot(tasksRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTasks(data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
      setLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      showToast("Sync error: check permissions", "error");
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  // --- Handlers ---
  const handleSaveTask = async (taskData) => {
    if (!user) return;
    try {
      const tasksRef = collection(db, 'users', user.uid, 'tasks');
      if (editingTask) {
        await updateDoc(doc(tasksRef, editingTask.id), { ...taskData, updatedAt: Date.now() });
        showToast("Task updated successfully");
      } else {
        const newRef = doc(tasksRef);
        await setDoc(newRef, { 
          ...taskData, 
          id: newRef.id, 
          status: taskData.status || STATUSES.TODO, 
          createdAt: Date.now(), 
          updatedAt: Date.now() 
        });
        showToast("Task created successfully");
      }
      setIsModalOpen(false);
      setEditingTask(null);
    } catch (e) { 
      showToast(e.message, "error"); 
    }
  };

  const handleDeleteTask = async (id) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'tasks', id));
      showToast("Task removed");
    } catch (e) { 
      showToast("Delete failed", "error"); 
    }
  };

  const handleUpdateStatus = async (id, status) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'tasks', id), {
        status,
        updatedAt: Date.now()
      });
    } catch (e) { 
      showToast("Update failed", "error"); 
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      showToast("Signed out");
    } catch (e) {
      showToast("Error signing out", "error");
    }
  };

  // --- Theme Handling ---
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleTheme = () => {
    setIsDarkMode(prev => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
      return next;
    });
  };

  // --- Helpers ---
  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      const match = (t.title || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
                    (t.description || "").toLowerCase().includes(searchQuery.toLowerCase());
      const filter = statusFilter === 'All' || t.status === statusFilter;
      return match && filter;
    });
  }, [tasks, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === STATUSES.COMPLETED).length;
    return { total, completed, rate: total ? Math.round((completed / total) * 100) : 0 };
  }, [tasks]);

  if (loading && !user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0f1115]">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin mb-4" />
        <p className="text-slate-500 dark:text-slate-400 font-medium">Preparing your workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen showToast={showToast} />;
  }

  return (
    <div className="flex h-screen bg-[#f8fafc] dark:bg-[#0f1115] text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-hidden font-inter">
      
      {/* Sidebar Overlay */}
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#16191f] border-r border-slate-200 dark:border-slate-800 transform transition-transform lg:translate-x-0 lg:static flex flex-col ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 flex items-center px-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg shadow-lg shadow-indigo-600/20">
              <CheckSquare className="text-white h-5 w-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">Taskscape</span>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <NavItem 
            active={currentView === 'dashboard'} 
            onClick={() => { setCurrentView('dashboard'); setIsSidebarOpen(false); }}
            icon={<LayoutDashboard size={18} />}
            label="Dashboard"
          />
          <NavItem 
            active={currentView === 'board'} 
            onClick={() => { setCurrentView('board'); setIsSidebarOpen(false); }}
            icon={<KanbanSquare size={18} />}
            label="Task Board"
          />
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-3 px-4 py-3 mb-2 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
             <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs uppercase">
              {user.email?.[0] || 'U'}
             </div>
             <div className="flex-1 min-w-0">
               <p className="text-xs font-bold truncate">{user.email}</p>
               <p className="text-[10px] text-slate-500">Personal Space</p>
             </div>
          </div>

          <button onClick={toggleTheme} className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <div className="flex items-center gap-3">
              {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
              <span>{isDarkMode ? 'Light' : 'Dark'} Mode</span>
            </div>
            <div className={`w-8 h-4 rounded-full relative transition-colors ${isDarkMode ? 'bg-indigo-500' : 'bg-slate-300'}`}>
              <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${isDarkMode ? 'left-4' : 'left-0.5'}`} />
            </div>
          </button>
          
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center justify-between px-6 bg-white/80 dark:bg-[#16191f]/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 z-40">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"><Menu size={20} /></button>
            <h1 className="text-xl font-bold dark:text-white capitalize tracking-tight">{currentView}</h1>
          </div>
          <button 
            onClick={() => { setEditingTask(null); setIsModalOpen(true); }} 
            className="bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2"
          >
            <Plus size={18} /> Add Task
          </button>
        </header>

        <main className="flex-1 overflow-auto p-6 lg:p-8 custom-scrollbar">
          {currentView === 'dashboard' ? (
            <DashboardView tasks={tasks} stats={stats} />
          ) : (
            <BoardView 
              tasks={filteredTasks} 
              searchQuery={searchQuery} setSearchQuery={setSearchQuery}
              statusFilter={statusFilter} setStatusFilter={setStatusFilter}
              onUpdateStatus={handleUpdateStatus}
              onEdit={t => { setEditingTask(t); setIsModalOpen(true); }}
              onDelete={handleDeleteTask}
            />
          )}
        </main>
      </div>

      {isModalOpen && <TaskModal task={editingTask} onClose={() => setIsModalOpen(false)} onSave={handleSaveTask} />}
      
      {/* Toast System */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
        {toasts.map(t => (
          <div key={t.id} className={`px-5 py-4 rounded-2xl shadow-2xl text-white text-sm font-semibold flex items-center gap-3 animate-slide-up border border-white/10 ${t.type === 'error' ? 'bg-red-500' : 'bg-slate-900 dark:bg-indigo-600 shadow-indigo-500/20'}`}>
            {t.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Internal Components ---

function NavItem({ active, onClick, icon, label }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
        active 
          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      {icon} {label}
    </button>
  );
}

function DashboardView({ tasks, stats }) {
  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard label="Active Workspace" value={stats.total} color="slate" icon={<LayoutDashboard size={20}/>} />
        <StatCard label="Completed Tasks" value={stats.completed} color="emerald" icon={<CheckCircle2 size={20}/>} />
        <StatCard label="Productivity Score" value={`${stats.rate}%`} color="indigo" icon={<Calendar size={20}/>} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 bg-white dark:bg-[#16191f] p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-bold text-lg mb-6 dark:text-white flex items-center gap-2">
            Recent Work
          </h3>
          <div className="space-y-3">
            {tasks.slice(0, 5).map(t => (
              <div key={t.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border border-transparent hover:border-slate-100 dark:hover:border-slate-700">
                <div className="flex items-center gap-4 min-w-0">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${t.status === STATUSES.COMPLETED ? 'bg-emerald-500 shadow-sm shadow-emerald-500/40' : 'bg-slate-300'}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold dark:text-slate-200 truncate">{t.title}</p>
                    <p className="text-[10px] text-slate-500 truncate">{t.description || 'No description'}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end shrink-0">
                   <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-tight ${STATUS_COLORS[t.status]}`}>
                    {t.status}
                  </span>
                  <span className="text-[9px] text-slate-400 mt-1">{t.dueDate || 'No date'}</span>
                </div>
              </div>
            ))}
            {tasks.length === 0 && (
              <div className="py-12 text-center">
                <p className="text-slate-400 italic text-sm">Your task list is empty. Start by adding one!</p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
           <div className="bg-indigo-600 p-8 rounded-3xl text-white relative overflow-hidden shadow-xl shadow-indigo-600/30 min-h-[220px] flex flex-col justify-center">
            <div className="relative z-10">
              <h3 className="font-bold text-2xl mb-2">Workspace Health</h3>
              <p className="text-indigo-100 text-sm mb-8 leading-relaxed">You have completed {stats.completed} tasks this period.</p>
              <div className="h-3 w-full bg-white/20 rounded-full overflow-hidden mb-4">
                <div className="h-full bg-white transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(255,255,255,0.5)]" style={{ width: `${stats.rate}%` }} />
              </div>
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="opacity-80 uppercase tracking-widest">Progress</span>
                <span>{stats.rate}%</span>
              </div>
            </div>
            {/* Decoration */}
            <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
            <div className="absolute -top-10 -left-10 w-32 h-32 bg-indigo-400/20 rounded-full blur-2xl" />
          </div>

          <div className="bg-emerald-500/10 dark:bg-emerald-500/5 p-6 rounded-2xl border border-emerald-500/20">
             <div className="flex items-center gap-3 mb-3">
               <div className="p-2 bg-emerald-500 rounded-lg">
                  <CheckCircle2 size={18} className="text-white" />
               </div>
               <p className="font-bold text-emerald-700 dark:text-emerald-400">Task Tip</p>
             </div>
             <p className="text-sm text-emerald-800/70 dark:text-emerald-300/60 leading-relaxed italic">
               "Breaking large tasks into smaller sub-tasks increases completion probability by 40%."
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function BoardView({ tasks, searchQuery, setSearchQuery, statusFilter, setStatusFilter, onUpdateStatus, onEdit, onDelete }) {
  return (
    <div className="h-full flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" placeholder="Filter by title or description..." 
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white dark:bg-[#16191f] border border-slate-200 dark:border-slate-800 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white transition-all shadow-sm"
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto shrink-0">
          <div className="bg-white dark:bg-[#16191f] border border-slate-200 dark:border-slate-800 p-1 rounded-2xl flex items-center shadow-sm">
             <Filter size={16} className="mx-3 text-slate-400" />
             <select 
              value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="bg-transparent border-none py-2 pr-8 text-sm font-bold outline-none dark:text-white cursor-pointer"
            >
              <option value="All">All Views</option>
              {Object.values(STATUSES).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 flex-1 min-h-0 overflow-x-auto pb-4 custom-scrollbar lg:overflow-x-visible">
        {Object.values(STATUSES).map(status => {
          const columnTasks = tasks.filter(t => t.status === status);
          return (
            <div key={status} className="flex flex-col h-full min-w-[320px]">
              <div className="mb-4 flex justify-between items-center px-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm tracking-tight text-slate-700 dark:text-slate-200">{status}</span>
                  <span className="bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-lg text-[10px] font-black">
                    {columnTasks.length}
                  </span>
                </div>
              </div>
              
              <div className="flex-1 space-y-4 overflow-y-auto pr-1 custom-scrollbar">
                {columnTasks.map(task => (
                  <div key={task.id} className="group bg-white dark:bg-[#1c2128] p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-bold text-sm dark:text-white leading-tight group-hover:text-indigo-600 transition-colors">{task.title}</h4>
                      <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => onEdit(task)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all"><Edit2 size={14} /></button>
                        <button onClick={() => onDelete(task.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"><Trash2 size={14} /></button>
                      </div>
                    </div>
                    
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 line-clamp-3 leading-relaxed">
                      {task.description || 'No description provided for this task.'}
                    </p>
                    
                    <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                      <div className="relative">
                        <select 
                          value={task.status} 
                          onChange={e => onUpdateStatus(task.id, e.target.value)}
                          className={`text-[10px] font-black px-3 py-1.5 rounded-full border-none outline-none cursor-pointer hover:ring-2 ring-indigo-500/20 transition-all ${STATUS_COLORS[task.status]}`}
                        >
                          {Object.values(STATUSES).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                      
                      {task.dueDate ? (
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded-lg">
                          <Calendar size={12}/> {task.dueDate}
                        </div>
                      ) : (
                        <div className="text-[10px] font-bold text-slate-300 italic">No deadline</div>
                      )}
                    </div>
                  </div>
                ))}
                
                {columnTasks.length === 0 && (
                  <div className="h-32 border-2 border-dashed border-slate-200 dark:border-slate-800/40 rounded-3xl flex flex-col items-center justify-center gap-2 opacity-50 grayscale">
                    <CheckCircle2 size={24} className="text-slate-300" />
                    <span className="text-[10px] uppercase font-black text-slate-400">Clear</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Common UI Components ---

function StatCard({ label, value, color, icon }) {
  const themes = {
    slate: 'bg-white dark:bg-[#16191f] text-slate-900 border-slate-200 dark:border-slate-800 shadow-sm',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/10 text-emerald-900 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20 shadow-emerald-500/5',
    indigo: 'bg-indigo-50 dark:bg-indigo-900/10 text-indigo-900 dark:text-indigo-400 border-indigo-100 dark:border-indigo-500/20 shadow-indigo-500/5'
  };

  const iconColors = {
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    emerald: 'bg-emerald-500 text-white',
    indigo: 'bg-indigo-600 text-white'
  };

  return (
    <div className={`p-6 rounded-3xl border transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${themes[color]}`}>
      <div className="flex justify-between items-start">
        <div className={`p-2.5 rounded-xl ${iconColors[color]}`}>
          {icon}
        </div>
        <span className="text-[10px] font-black uppercase opacity-60 tracking-widest mt-1">{label}</span>
      </div>
      <p className="text-3xl font-black mt-4 dark:text-white leading-none tracking-tight">{value}</p>
    </div>
  );
}

function TaskModal({ task, onClose, onSave }) {
  const [data, setData] = useState({
    title: task?.title || '',
    description: task?.description || '',
    dueDate: task?.dueDate || '',
    status: task?.status || STATUSES.TODO
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-fade-in" onClick={onClose}>
      <div className="bg-white dark:bg-[#16191f] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 transform animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <h2 className="text-xl font-bold dark:text-white">{task ? 'Edit Task' : 'New Task'}</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all"><X size={20}/></button>
        </div>
        
        <form onSubmit={e => { e.preventDefault(); onSave(data); }} className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Task Title</label>
            <input 
              required autoFocus value={data.title} onChange={e => setData({...data, title: e.target.value})}
              placeholder="What needs to be done?"
              className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white font-bold placeholder:font-medium placeholder:opacity-40 transition-all"
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Detailed Description</label>
            <textarea 
              rows="4" value={data.description} onChange={e => setData({...data, description: e.target.value})}
              placeholder="Add specific details or instructions..."
              className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white text-sm resize-none placeholder:opacity-40 transition-all font-medium"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Deadline</label>
              <input 
                type="date" value={data.dueDate} onChange={e => setData({...data, dueDate: e.target.value})}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl outline-none text-sm dark:text-white font-bold"
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Phase</label>
              <select 
                value={data.status} onChange={e => setData({...data, status: e.target.value})}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl outline-none text-sm dark:text-white font-black cursor-pointer"
              >
                {Object.values(STATUSES).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          
          <div className="pt-4 flex items-center gap-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-3.5 text-xs font-black text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors uppercase tracking-widest">
              Cancel
            </button>
            <button type="submit" className="flex-[2] py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-600/30 active:scale-95 transition-all">
              {task ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AuthScreen({ showToast }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return showToast("Enter credentials", "error");
    
    setIsAuthenticating(true);
    try {
      if (isRegister) {
        await createUserWithEmailAndPassword(auth, email, password);
        showToast("Account ready!");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        showToast("Welcome back!");
      }
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleGoogle = async () => {
    setIsAuthenticating(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      showToast("Google sync success!");
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div className="h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-[#0f1115] p-6">
      <div className="max-w-md w-full animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 bg-indigo-600 rounded-2xl shadow-xl shadow-indigo-600/30 mb-4">
            <CheckSquare className="text-white h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black dark:text-white tracking-tight">Taskscape</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Efficient workspace for modern teams</p>
        </div>

        <div className="bg-white dark:bg-[#16191f] p-8 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800">
          <h2 className="text-xl font-bold dark:text-white mb-6">
            {isRegister ? 'Create Account' : 'Sign In'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
               <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
               <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white transition-all"
              />
            </div>

            <button
              disabled={isAuthenticating}
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:opacity-50 text-white py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
            >
              {isAuthenticating ? <Loader2 size={18} className="animate-spin" /> : (isRegister ? 'Sign Up' : 'Continue')}
            </button>
          </form>

          <div className="relative my-8 text-center">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100 dark:border-slate-800"></div></div>
            <span className="relative bg-white dark:bg-[#16191f] px-4 text-xs font-black uppercase tracking-widest text-slate-400">or</span>
          </div>

          <button
            onClick={handleGoogle}
            disabled={isAuthenticating}
            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white py-3.5 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm"
          >
            Continue with Google
          </button>

          <p className="mt-8 text-center text-xs font-bold text-slate-500">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}
            <button 
              onClick={() => setIsRegister(!isRegister)}
              className="ml-1 text-indigo-600 hover:underline"
            >
              {isRegister ? 'Log in here' : 'Register now'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

// --- Global Styles ---
const style = document.createElement('style');
style.innerHTML = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
  
  :root {
    --indigo-600: #4f46e5;
  }

  .font-inter { font-family: 'Inter', sans-serif; }
  
  .animate-fade-in { animation: fadeIn 0.4s ease-out; }
  .animate-slide-up { animation: slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
  
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes slideUp { 
    from { opacity: 0; transform: translateY(20px) scale(0.95); } 
    to { opacity: 1; transform: translateY(0) scale(1); } 
  }
  
  .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
  .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
  .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 20px; }
  .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); }
  
  input[type="date"]::-webkit-calendar-picker-indicator {
    filter: invert(0.5);
    cursor: pointer;
  }
  .dark input[type="date"]::-webkit-calendar-picker-indicator {
    filter: invert(1);
  }

  /* Glassmorphism for specific elements */
  .glass {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
  }
  .dark .glass {
    background: rgba(22, 25, 31, 0.7);
  }
`;
document.head.appendChild(style);