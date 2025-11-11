import React, { useState, createContext, useContext, useMemo, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';
import type { User } from './types';
import { initialSettings } from './types';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import StatisticsPage from './pages/StatisticsPage';
import { ProfilePage, SettingsPage, PaymentPage } from './pages/OtherPages';
import RecordAttendancePage from './pages/RecordAttendancePage';
import LogViewerPage from './pages/LogViewerPage';
import MemberCheckInPage from './pages/MemberCheckInPage';
import MembersPage from './pages/MembersPage';
import { auth, database } from './firebase';

import { 
    LayoutDashboard, 
    BarChart3, 
    CreditCard, 
    User as UserIcon, 
    Users,
    Settings, 
    LogOut,
    Menu,
    X,
    Briefcase
} from 'lucide-react';


// Authentication Context
interface AuthContextType {
  user: User | null;
  login: (user: User) => void;
  logout: () => void;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};

// Splash Screen Component
const SplashScreen: React.FC = () => {
    return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gray-100">
            <div className="flex flex-col items-center justify-center">
                <Briefcase className="h-20 w-20 text-indigo-600" />
                <h1 className="mt-6 text-3xl sm:text-4xl font-extrabold text-gray-900 text-center px-4">
                    NYSC Admin Portal
                </h1>
                <div className="mt-8 flex space-x-2">
                    <div className="h-3 w-3 bg-indigo-600 rounded-full animate-pulse"></div>
                    <div className="h-3 w-3 bg-indigo-600 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                    <div className="h-3 w-3 bg-indigo-600 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                </div>
            </div>
        </div>
    );
};

// Protected Route Component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    if (!user) {
        return <Navigate to="/" replace />;
    }
    return <>{children}</>;
};

// Sidebar Navigation Item Component
interface NavItemProps {
    to: string;
    icon: React.ReactElement;
    label: string;
    onClick?: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ to, icon, label, onClick }) => (
    <NavLink
        to={to}
        onClick={onClick}
        className={({ isActive }) =>
            `flex items-center px-4 py-3 text-gray-300 hover:bg-gray-700 hover:text-white rounded-lg transition-colors duration-200 ${
                isActive ? 'bg-gray-700 text-white' : ''
            }`
        }
    >
        {React.cloneElement(icon, { className: 'h-5 w-5 mr-3' })}
        <span className="font-medium">{label}</span>
    </NavLink>
);

// Main Layout Component
const MainLayout: React.FC = () => {
    const { user, logout } = useAuth();
    const location = useLocation();
    const [isSidebarOpen, setSidebarOpen] = useState(false);

    const pageTitle = useMemo(() => {
        const path = location.pathname.replace('/', '');
        if (path === 'dashboard') return 'Dashboard';
        if (path === 'record-attendance') return 'Record Attendance';
        if (path === 'log-viewer') return 'Log Viewer';
        if (!path) return 'Dashboard';
        return path.charAt(0).toUpperCase() + path.slice(1);
    }, [location]);

    return (
        <div className="flex h-screen bg-gray-100">
            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-30 w-64 bg-gray-800 text-white transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 ease-in-out md:relative md:translate-x-0`}>
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
                    <h1 className="text-2xl font-bold text-white">NYSC Admin</h1>
                     <button onClick={() => setSidebarOpen(false)} className="md:hidden text-gray-400 hover:text-white">
                        <X size={24} />
                    </button>
                </div>
                <nav className="p-4 space-y-2">
                    <NavItem to="/dashboard" icon={<LayoutDashboard />} label="Dashboard" onClick={() => setSidebarOpen(false)} />
                    <NavItem to="/statistics" icon={<BarChart3 />} label="Statistics" onClick={() => setSidebarOpen(false)} />
                    <NavItem to="/payment" icon={<CreditCard />} label="Payment" onClick={() => setSidebarOpen(false)} />
                    <NavItem to="/members" icon={<Users />} label="Members" onClick={() => setSidebarOpen(false)} />
                    <NavItem to="/profile" icon={<UserIcon />} label="Profile" onClick={() => setSidebarOpen(false)} />
                    <NavItem to="/settings" icon={<Settings />} label="Settings" onClick={() => setSidebarOpen(false)} />
                </nav>
                <div className="absolute bottom-0 left-0 w-full p-4 border-t border-gray-700">
                    {user?.settings?.showLogoutButton && (
                         <button
                            onClick={logout}
                            className="flex items-center w-full px-4 py-3 text-gray-300 hover:bg-gray-700 hover:text-white rounded-lg transition-colors duration-200"
                        >
                            <LogOut className="h-5 w-5 mr-3" />
                            <span className="font-medium">Logout</span>
                        </button>
                    )}
                </div>
            </aside>

             {/* Backdrop for mobile */}
            {isSidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black opacity-50 z-20 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                ></div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className="sticky top-0 z-10 flex items-center justify-between p-4 bg-white border-b">
                    <div className="flex items-center">
                        <button onClick={() => setSidebarOpen(true)} className="text-gray-500 focus:outline-none md:hidden mr-4">
                            <Menu size={24} />
                        </button>
                        <h2 className="text-2xl font-semibold text-gray-800">{pageTitle}</h2>
                    </div>
                    <div className="flex items-center space-x-4">
                        <div className="flex items-center">
                             <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                                <UserIcon className="h-6 w-6 text-gray-500" />
                            </div>
                            <div className="ml-3 hidden sm:block">
                                <p className="text-sm font-medium text-gray-700">{user?.name}</p>
                                <p className="text-xs text-gray-500">Admin</p>
                            </div>
                        </div>
                    </div>
                </header>
                <main className="flex-1 overflow-y-auto bg-gray-100 p-4 sm:p-6">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

// App Component
const App: React.FC = () => {
    const [isLoading, setIsLoading] = useState(true);
    const [user, setUser] = useState<User | null>(null);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
            if (firebaseUser) {
                try {
                    const userRef = database.ref('users/' + firebaseUser.uid);
                    const snapshot = await userRef.once('value');
                    const dbUser = snapshot.val();
                    
                    if (dbUser) {
                        setUser({
                            id: firebaseUser.uid,
                            email: firebaseUser.email!,
                            name: `${dbUser.firstName} ${dbUser.lastName}`,
                            firstName: dbUser.firstName,
                            lastName: dbUser.lastName,
                            phoneNumber: dbUser.phoneNumber,
                            cdsName: dbUser.cdsName,
                            settings: { ...initialSettings, ...dbUser.settings },
                        });
                    } else {
                        // User exists in Auth but not in DB, maybe sign-up was interrupted
                        // Forcing logout to ensure data consistency
                        auth.signOut();
                        setUser(null);
                    }
                } catch (error) {
                    console.error("Failed to fetch user data:", error);
                    auth.signOut();
                    setUser(null);
                }
            } else {
                setUser(null);
            }
            // Hide splash screen after first auth check completes
            if (isLoading) {
                setIsLoading(false);
            }
        });

        // Cleanup subscription on unmount
        return () => unsubscribe();
    }, [isLoading]);

    const login = (userData: User) => {
        // This function is now a no-op as onAuthStateChanged handles state updates.
        // It's kept for context provider consistency.
    };

    const logout = () => {
        auth.signOut();
    };
    
    const authContextValue = useMemo(() => ({ user, login, logout, setUser }), [user]);

    if (isLoading) {
        return <SplashScreen />;
    }

    return (
        <AuthContext.Provider value={authContextValue}>
            <HashRouter>
                <Routes>
                    <Route path="/" element={user ? <Navigate to="/dashboard" /> : <AuthPage />} />
                    <Route path="/member/check-in/:adminId" element={<MemberCheckInPage />} />
                    <Route
                        path="/*"
                        element={
                            <ProtectedRoute>
                                <MainLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route path="dashboard" element={<DashboardPage />} />
                        <Route path="statistics" element={<StatisticsPage />} />
                        <Route path="payment" element={<PaymentPage />} />
                        <Route path="profile" element={<ProfilePage />} />
                        <Route path="settings" element={<SettingsPage />} />
                        <Route path="record-attendance" element={<RecordAttendancePage />} />
                        <Route path="log-viewer" element={<LogViewerPage />} />
                        <Route path="members" element={<MembersPage />} />
                        <Route path="*" element={<Navigate to="/dashboard" />} />
                    </Route>
                </Routes>
            </HashRouter>
        </AuthContext.Provider>
    );
};

export default App;